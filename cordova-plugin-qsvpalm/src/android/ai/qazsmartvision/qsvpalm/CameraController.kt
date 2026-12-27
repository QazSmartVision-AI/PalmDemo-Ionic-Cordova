package ai.qazsmartvision.qsvpalm

import ai.qazsmartvision.palmsdk.YuvFrame
import android.app.Activity
import android.graphics.Color
import android.os.SystemClock
import android.util.Size
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageProxy
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.core.content.ContextCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleOwner
import androidx.lifecycle.LifecycleRegistry
import org.json.JSONObject
import java.util.concurrent.Executors

/**
 * The live camera, shown behind the transparent WebView. It analyzes one YUV frame at a time and
 * sends what it found to JavaScript; the next frame waits until JavaScript releases this one
 * (PalmEngine.busy). Call on the UI thread.
 */
class CameraController(
    private val activity: Activity,
    private val parent: ViewGroup,
    private val webView: View,
) : LifecycleOwner {
    private val registry = LifecycleRegistry(this)
    private val analysisExecutor = Executors.newSingleThreadExecutor()
    private val previewView = PreviewView(activity).apply { scaleType = PreviewView.ScaleType.FILL_CENTER }
    private var released = false
    private var front = false
    private var onEvent: ((JSONObject) -> Unit)? = null

    override val lifecycle: Lifecycle get() = registry

    fun start(front: Boolean, onEvent: (JSONObject) -> Unit) {
        this.front = front
        this.onEvent = onEvent
        // The preview takes the WebView's place in the layout, so boxes drawn in the page line up.
        val place = webView.layoutParams as? FrameLayout.LayoutParams
        parent.addView(previewView, 0, place?.let { FrameLayout.LayoutParams(it) } ?: webView.layoutParams)
        webView.setBackgroundColor(Color.TRANSPARENT)
        webView.bringToFront()
        PalmEngine.release()
        registry.currentState = Lifecycle.State.RESUMED
        val future = ProcessCameraProvider.getInstance(activity)
        future.addListener({ if (!released) bind(future.get()) }, ContextCompat.getMainExecutor(activity))
    }

    fun pause() {
        registry.currentState = Lifecycle.State.CREATED
    }

    fun resume() {
        registry.currentState = Lifecycle.State.RESUMED
    }

    fun release() {
        if (released) return
        released = true
        onEvent = null
        registry.currentState = Lifecycle.State.DESTROYED
        analysisExecutor.shutdown()
        parent.removeView(previewView)
        webView.setBackgroundColor(Color.WHITE)
        PalmEngine.release()
    }

    private fun bind(provider: ProcessCameraProvider) {
        provider.unbindAll()
        // Preview and analysis share 16:9 so that boxes line up with the preview.
        @Suppress("DEPRECATION")
        val preview = Preview.Builder().setTargetResolution(Size(720, 1280)).build()
            .also { it.setSurfaceProvider(previewView.surfaceProvider) }
        @Suppress("DEPRECATION")
        val analysis = ImageAnalysis.Builder()
            .setTargetResolution(Size(720, 1280))
            .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
            .setOutputImageFormat(ImageAnalysis.OUTPUT_IMAGE_FORMAT_YUV_420_888)
            .build()
        analysis.setAnalyzer(analysisExecutor) { frame -> analyze(frame) }
        try {
            val selector = if (front) CameraSelector.DEFAULT_FRONT_CAMERA else CameraSelector.DEFAULT_BACK_CAMERA
            provider.bindToLifecycle(this, selector, preview, analysis)
        } catch (error: Exception) {
            onEvent?.invoke(JSONObject().put("error", "The camera is not available."))
        }
    }

    private fun analyze(frame: ImageProxy) {
        frame.use {
            val send = onEvent ?: return
            if (PalmEngine.busy) return
            val sdk = PalmEngine.sdk ?: return
            try {
                val bitmap = it.toYuvFrame().toBitmap(it.imageInfo.rotationDegrees)
                val start = SystemClock.elapsedRealtime()
                val palm = sdk.detect(bitmap)
                val detectMs = SystemClock.elapsedRealtime() - start
                PalmEngine.busy = true
                PalmEngine.held = palm?.let { found -> PalmEngine.Held(bitmap, found) }
                send(JSONObject()
                    .put("width", bitmap.width)
                    .put("height", bitmap.height)
                    .put("palm", PalmEngine.toJson(palm))
                    .put("detectMs", detectMs)
                    .put("mirrored", front))
            } catch (e: Exception) {
                send(JSONObject().put("error", e.message ?: e.toString()))
            }
        }
    }
}

/** The Y, U and V planes of a CameraX frame, with their strides, as the SDK reads them. */
internal fun ImageProxy.toYuvFrame(): YuvFrame {
    fun bytes(plane: ImageProxy.PlaneProxy): ByteArray {
        val buffer = plane.buffer
        buffer.rewind()
        return ByteArray(buffer.remaining()).also { buffer.get(it) }
    }
    val y = planes[0]
    val u = planes[1]
    val v = planes[2]
    return YuvFrame(
        width = width,
        height = height,
        y = bytes(y), yRowStride = y.rowStride,
        u = bytes(u), uRowStride = u.rowStride, uPixelStride = u.pixelStride,
        v = bytes(v), vRowStride = v.rowStride, vPixelStride = v.pixelStride,
    )
}
