# PolyDrug AI ProGuard / R8 Keep Rules

-keep class com.polydrugai.app.data.model.** { *; }
-keepclassmembers class com.polydrugai.app.data.model.** { *; }
-keepattributes Signature,InnerClasses,EnclosingMethod
-keepattributes *Annotation*

# Retrofit & OkHttp
-dontwarn retrofit2.**
-keepclassmembers,allowshrinking,allowobfuscation interface * {
    @retrofit2.http.* <methods>;
}
-dontwarn okhttp3.**
-dontwarn okio.**
