package ai.qazsmartvision.qsvpalm

import ai.qazsmartvision.palmsdk.Palm
import ai.qazsmartvision.palmsdk.QsvPalm
import android.graphics.Bitmap
import android.util.Base64
import org.json.JSONObject

/** The SDK instance and the camera frame that JavaScript is looking at. */
internal object PalmEngine {
    @Volatile var sdk: QsvPalm? = null

    class Held(val bitmap: Bitmap, val palm: Palm)

    /** True from an onFrame event until JavaScript releases it; no frame is analyzed meanwhile. */
    @Volatile var busy = false
    @Volatile var held: Held? = null

    fun require(): QsvPalm = sdk ?: throw IllegalStateException("QsvPalm was not created.")

    fun release() {
        held = null
        busy = false
    }

    fun base64(bytes: ByteArray): String = Base64.encodeToString(bytes, Base64.NO_WRAP)

    fun toJson(palm: Palm?): Any = palm?.let {
        val box = it.bounds()
        JSONObject()
            .put("left", box.left.toDouble())
            .put("top", box.top.toDouble())
            .put("right", box.right.toDouble())
            .put("bottom", box.bottom.toDouble())
            .put("confidence", it.confidence.toDouble())
            .put("usable", it.isUsable)
    } ?: JSONObject.NULL
}
