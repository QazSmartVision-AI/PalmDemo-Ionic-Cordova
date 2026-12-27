import Cordova
import UIKit
import WebKit

/// Cordova bridge to the Palm SDK. The work is in QsvpalmBackend and QsvpalmCameraController.
@objc(QsvpalmPlugin)
public class QsvpalmPlugin: CDVPlugin {
    private let backend = QsvpalmBackend()
    private var camera: QsvpalmCameraController?
    private var container: UIView?

    private func arg<T>(_ command: CDVInvokedUrlCommand, _ index: Int, _ fallback: T) -> T {
        index < command.arguments.count ? (command.arguments[index] as? T ?? fallback) : fallback
    }

    private func send(_ result: CDVPluginResult, _ command: CDVInvokedUrlCommand) {
        commandDelegate.send(result, callbackId: command.callbackId)
    }

    private func resolver(_ command: CDVInvokedUrlCommand) -> QsvpalmBackend.Resolve {
        { value in
            if let object = value as? [String: Any] {
                self.send(CDVPluginResult(status: .ok, messageAs: object), command)
            } else if let array = value as? [Any] {
                self.send(CDVPluginResult(status: .ok, messageAs: array), command)
            } else {
                self.send(CDVPluginResult(status: .ok), command)
            }
        }
    }

    private func rejecter(_ command: CDVInvokedUrlCommand) -> QsvpalmBackend.Reject {
        { code, message in
            self.send(CDVPluginResult(status: .error, messageAs: ["code": code, "message": message]), command)
        }
    }

    @objc(applicationId:) func applicationId(_ command: CDVInvokedUrlCommand) {
        send(CDVPluginResult(status: .ok, messageAs: Bundle.main.bundleIdentifier ?? ""), command)
    }

    @objc(create:) func create(_ command: CDVInvokedUrlCommand) {
        backend.create(license: arg(command, 0, ""), resolve: resolver(command), reject: rejecter(command))
    }

    @objc(analyzePhoto:) func analyzePhoto(_ command: CDVInvokedUrlCommand) {
        backend.analyzePhoto(path: arg(command, 0, ""), maxEdge: arg(command, 1, 1600),
                             resolve: resolver(command), reject: rejecter(command))
    }

    @objc(extractFrame:) func extractFrame(_ command: CDVInvokedUrlCommand) {
        backend.extractFrame(wantSharpness: arg(command, 0, false), minSharpness: arg(command, 1, 0.0),
                             resolve: resolver(command), reject: rejecter(command))
    }

    @objc(releaseFrame:) func releaseFrame(_ command: CDVInvokedUrlCommand) {
        backend.releaseFrame()
        send(CDVPluginResult(status: .ok), command)
    }

    @objc(scores:) func scores(_ command: CDVInvokedUrlCommand) {
        backend.scores(probe: arg(command, 0, ""), templates: arg(command, 1, [String]()),
                       resolve: resolver(command), reject: rejecter(command))
    }

    @objc(cameraStart:) func cameraStart(_ command: CDVInvokedUrlCommand) {
        stop()
        let front = arg(command, 0, "back") == "front"

        // The preview sits behind the transparent WebView.
        let view = UIView(frame: webView.frame)
        view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        webView.superview?.insertSubview(view, belowSubview: webView)
        webView.isOpaque = false
        webView.backgroundColor = .clear
        (webView as? WKWebView)?.scrollView.backgroundColor = .clear
        container = view

        let controller = QsvpalmCameraController()
        let emit: (NSDictionary) -> Void = { [weak self] payload in
            var event = payload as? [String: Any] ?? [:]
            if let message = event["message"] { event = ["error": message] }
            let result = CDVPluginResult(status: .ok, messageAs: event)
            result.keepCallback = true
            self?.send(result, command)
        }
        controller.onFrame = emit
        controller.onError = emit
        controller.attach(to: view)
        controller.layout(bounds: view.bounds)
        controller.setRunning(true, front: front)
        camera = controller
    }

    @objc(cameraStop:) func cameraStop(_ command: CDVInvokedUrlCommand) {
        stop()
        send(CDVPluginResult(status: .ok), command)
    }

    private func stop() {
        camera?.onFrame = nil
        camera?.onError = nil
        camera?.setRunning(false, front: false)
        camera = nil
        container?.removeFromSuperview()
        container = nil
        webView.isOpaque = true
        webView.backgroundColor = .white
    }
}
