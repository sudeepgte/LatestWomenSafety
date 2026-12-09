import com.android.build.gradle.LibraryExtension

allprojects {
    repositories {
        google()
        mavenCentral()
    }
}

val newBuildDir: Directory =
    rootProject.layout.buildDirectory
        .dir("../../build")
        .get()
rootProject.layout.buildDirectory.value(newBuildDir)

subprojects {
    val newSubprojectBuildDir: Directory = newBuildDir.dir(project.name)
    project.layout.buildDirectory.value(newSubprojectBuildDir)
    project.evaluationDependsOn(":app")

    // Windows + cross-drive pub cache (C:) vs project (D:): Kotlin IC cannot
    // relativize plugin sources to android/ (KT-63983). Disable IC only for
// those external plugin modules; :app stays incremental.
if (!projectDir.canonicalPath.startsWith(rootDir.canonicalPath)) {
    extra["kotlin.incremental"] = "false"
}

pluginManager.withPlugin("com.android.library") {
    // CameraX 1.5 API jars mention CallbackToFutureAdapter in type annotations.
    // Without this jar on the plugin compile classpath, javac fails camera_android_camerax.
    dependencies {
        add("compileOnly", "androidx.concurrent:concurrent-futures:1.2.0")
    }
    extensions.configure(LibraryExtension::class.java) {
        compileSdk = 36
        defaultConfig {
            ndk {
                abiFilters.addAll(listOf("armeabi-v7a", "arm64-v8a"))
            }
        }
        lint {
            abortOnError = false
            checkReleaseBuilds = false
        }
    }
}
}

tasks.register<Delete>("clean") {
delete(rootProject.layout.buildDirectory)
}
