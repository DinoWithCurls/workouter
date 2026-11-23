package expo.modules.deviceid

import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class DeviceIdModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("DeviceId")

    // ANDROID_ID is scoped to this app's signing key and this phone; it needs no permission.
    Function("getAndroidId") {
      val resolver = appContext.reactContext?.contentResolver
      resolver?.let { Settings.Secure.getString(it, Settings.Secure.ANDROID_ID) }
    }
  }
}
