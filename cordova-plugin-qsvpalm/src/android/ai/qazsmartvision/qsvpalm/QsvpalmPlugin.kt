package ai.qazsmartvision.qsvpalm

import ai.qazsmartvision.palmsdk.PalmException
import ai.qazsmartvision.palmsdk.PalmTemplate
import ai.qazsmartvision.palmsdk.QsvPalm
import android.Manifest
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.ImageDecoder
import android.graphics.Matrix
import android.net.Uri
import android.os.Build
import android.util.Base64
import android.view.ViewGroup
import androidx.exifinterface.media.ExifInterface
import org.apache.cordova.CallbackContext
import org.apache.cordova.CordovaPlugin
import org.apache.cordova.PluginResult
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.IOException
import java.nio.ByteBuffer
import java.util.concurrent.Executors
import kotlin.math.max
import kotlin.math.roundToInt

/** Cordova bridge to the Palm SDK (AAR). SDK calls run on one background thread. */
class QsvpalmPlugin : CordovaPlugin() {
    private val worker = Executors.newSingleThreadExecutor()
    private var camera: CameraController? = null
    private var cameraCallback: CallbackContext? = null
    private var cameraFront = false

    override fun execute(action: String, args: JSONArray, callback: CallbackContext): Boolean {
        when (action) {
            "applicationId" -> callback.success(cordova.activity.packageName)
            "create" -> run(callback) {
                if (PalmEngine.sdk == null) {
                    PalmEngine.sdk = QsvPalm.create(cordova.activity.applicationContext, args.getString(0))
                }
                null
            }
            "analyzePhoto" -> run(callback) { analyzePhoto(args.getString(0), args.getInt(1)) }
            "extractFrame" -> run(callback) { extractFrame(args.getBoolean(0), args.getDouble(1)) }
            "releaseFrame" -> {
                PalmEngine.release()
                callback.success()
            }
            "scores" -> run(callback) { scores(args.getString(0), args.getJSONArray(1)) }
            "cameraStart" -> startCamera(args.getString(0) == "front", callback)
            "cameraStop" -> cordova.activity.runOnUiThread {
                stopCamera()
                callback.success()
            }
            else -> return false
        }
        return true
    }

    override fun onPause(multitasking: Boolean) {
        camera?.pause()
    }

    override fun onResume(multitasking: Boolean) {
        camera?.resume()
    }

    override fun onDestroy() {
        stopCamera()
        worker.shutdown()
        super.onDestroy()
    }

    private fun run(callback: CallbackContext, work: () -> Any?) {
        worker.execute {
            try {
                when (val value = work()) {
                    is JSONObject -> callback.success(value)
                    is JSONArray -> callback.success(value)
                    else -> callback.success()
                }
            } catch (error: PalmException) {
                reject(callback, codeName(error.code), error.message)
            } catch (error: Exception) {
                reject(callback, "unknown", error.message ?: error.toString())
            }
        }
    }

    private fun reject(callback: CallbackContext, code: String, message: String?) {
        callback.error(JSONObject().put("code", code).put("message", message ?: code))
    }

    private fun analyzePhoto(path: String, maxEdge: Int): JSONObject {
        val sdk = PalmEngine.require()
        val image = decode(path, maxEdge)
        try {
            val palm = sdk.detect(image)
            val result = JSONObject()
                .put("width", image.width)
                .put("height", image.height)
                .put("palm", PalmEngine.toJson(palm))
            if (palm != null && palm.isUsable) {
                result.put("sharpness", sdk.sharpness(image, palm).toDouble())
                result.put("template", PalmEngine.base64(sdk.extractTemplate(image, palm).toByteArray()))
                result.put("preview", PalmEngine.base64(preview(image)))
            }
            return result
        } finally {
            image.recycle()
        }
    }

    private fun extractFrame(wantSharpness: Boolean, minSharpness: Double): JSONObject {
        val sdk = PalmEngine.require()
        val frame = PalmEngine.held ?: throw IllegalStateException("No camera frame.")
        val result = JSONObject()
        if (wantSharpness) {
            val value = sdk.sharpness(frame.bitmap, frame.palm).toDouble()
            result.put("sharpness", value)
            if (value < minSharpness) return result
        }
        val start = System.nanoTime()
        val template = sdk.extractTemplate(frame.bitmap, frame.palm)
        result.put("extractMs", (System.nanoTime() - start) / 1_000_000)
        return result.put("template", PalmEngine.base64(template.toByteArray()))
    }

    private fun scores(probe: String, templates: JSONArray): JSONArray {
        fun template(text: String) = PalmTemplate.fromByteArray(Base64.decode(text, Base64.NO_WRAP))
        val first = template(probe)
        val result = JSONArray()
        for (i in 0 until templates.length()) {
            result.put(PalmTemplate.verify(first, template(templates.getString(i))).toDouble())
        }
        return result
    }

    // --- Live camera ---

    private fun startCamera(front: Boolean, callback: CallbackContext) {
        cameraFront = front
        cameraCallback = callback
        if (!cordova.hasPermission(Manifest.permission.CAMERA)) {
            cordova.requestPermission(this, CAMERA_REQUEST, Manifest.permission.CAMERA)
            return
        }
        launchCamera()
    }

    private fun launchCamera() {
        val callback = cameraCallback ?: return
        cordova.activity.runOnUiThread {
            camera?.release()
            val view = webView.view
            camera = CameraController(cordova.activity, view.parent as ViewGroup, view).also {
                it.start(cameraFront) { event ->
                    callback.sendPluginResult(
                        PluginResult(PluginResult.Status.OK, event).apply { keepCallback = true })
                }
            }
        }
    }

    private fun stopCamera() {
        camera?.release()
        camera = null
        cameraCallback = null
    }

    override fun onRequestPermissionResult(requestCode: Int, permissions: Array<out String>,
                                           grantResults: IntArray) {
        if (requestCode != CAMERA_REQUEST) return
        if (grantResults.firstOrNull() == PackageManager.PERMISSION_GRANTED) launchCamera()
        else cameraCallback?.let { reject(it, "unknown", "Camera permission is needed.") }
    }

    /** Decodes an upright ARGB bitmap no larger than maxEdge on its longest side. */
    private fun decode(path: String, maxEdge: Int): Bitmap {
        val uri = if (path.startsWith("/")) Uri.fromFile(java.io.File(path)) else Uri.parse(path)
        val bytes = cordova.activity.contentResolver.openInputStream(uri)?.use { it.readBytes() }
            ?: throw IOException("The image could not be read.")
        val decoded = if (Build.VERSION.SDK_INT >= 28) {
            ImageDecoder.decodeBitmap(ImageDecoder.createSource(ByteBuffer.wrap(bytes))) { decoder, info, _ ->
                decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
                val edge = max(info.size.width, info.size.height)
                if (edge > maxEdge) {
                    val scale = maxEdge.toFloat() / edge
                    decoder.setTargetSize(max(1, (info.size.width * scale).roundToInt()),
                        max(1, (info.size.height * scale).roundToInt()))
                }
            }
        } else {
            decodeLegacy(bytes, maxEdge)
        }
        return if (decoded.config == Bitmap.Config.ARGB_8888) decoded
            else decoded.copy(Bitmap.Config.ARGB_8888, false).also { decoded.recycle() }
    }

    /** Android 7 to 8.1: BitmapFactory, then the EXIF orientation and the size limit. */
    private fun decodeLegacy(bytes: ByteArray, maxEdge: Int): Bitmap {
        val image = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
            ?: throw IOException("The image could not be decoded.")
        val transform = Matrix()
        when (ExifInterface(bytes.inputStream()).getAttributeInt(ExifInterface.TAG_ORIENTATION, 1)) {
            ExifInterface.ORIENTATION_FLIP_HORIZONTAL -> transform.setScale(-1f, 1f)
            ExifInterface.ORIENTATION_ROTATE_180 -> transform.setRotate(180f)
            ExifInterface.ORIENTATION_FLIP_VERTICAL -> transform.setScale(1f, -1f)
            ExifInterface.ORIENTATION_TRANSPOSE -> { transform.setRotate(90f); transform.postScale(-1f, 1f) }
            ExifInterface.ORIENTATION_ROTATE_90 -> transform.setRotate(90f)
            ExifInterface.ORIENTATION_TRANSVERSE -> { transform.setRotate(-90f); transform.postScale(-1f, 1f) }
            ExifInterface.ORIENTATION_ROTATE_270 -> transform.setRotate(-90f)
        }
        val edge = max(image.width, image.height)
        if (edge > maxEdge) transform.postScale(maxEdge.toFloat() / edge, maxEdge.toFloat() / edge)
        if (transform.isIdentity) return image
        val result = Bitmap.createBitmap(image, 0, 0, image.width, image.height, transform, true)
        if (result != image) image.recycle()
        return result
    }

    private fun preview(image: Bitmap): ByteArray {
        val scale = minOf(1f, 512f / max(image.width, image.height))
        val small = Bitmap.createScaledBitmap(image, max(1, (image.width * scale).toInt()),
            max(1, (image.height * scale).toInt()), true)
        val out = ByteArrayOutputStream()
        small.compress(Bitmap.CompressFormat.JPEG, 90, out)
        if (small !== image) small.recycle()
        return out.toByteArray()
    }

    private fun codeName(code: PalmException.Code): String {
        val parts = code.name.lowercase().split('_')
        return parts.first() + parts.drop(1).joinToString("") { it.replaceFirstChar(Char::uppercaseChar) }
    }

    companion object {
        private const val CAMERA_REQUEST = 7401
    }
}
