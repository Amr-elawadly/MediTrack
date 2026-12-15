const fs = require('fs');
const path = require('path');
const {
  withAppBuildGradle,
  withDangerousMod,
  withMainApplication,
} = require('expo/config-plugins');

const OCR_MODULE_KOTLIN = `package com.meditrack.app

import android.net.Uri
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import java.io.File

class MediTrackOcrModule(reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = NAME

  @ReactMethod
  fun recognizeText(imageUri: String, promise: Promise) {
    try {
      val parsedUri = if (imageUri.startsWith("file://") || imageUri.startsWith("content://")) {
        Uri.parse(imageUri)
      } else {
        Uri.fromFile(File(imageUri))
      }

      val inputImage = InputImage.fromFilePath(reactApplicationContext, parsedUri)
      val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)

      recognizer.process(inputImage)
        .addOnSuccessListener { visionText ->
          try {
            val result = Arguments.createMap()
            result.putString("fullText", visionText.text)

            val linesArray = Arguments.createArray()
            for (block in visionText.textBlocks) {
              for (line in block.lines) {
                val box = line.boundingBox
                val lineMap = Arguments.createMap()
                lineMap.putString("text", line.text)
                lineMap.putInt("height", box?.height() ?: 0)
                lineMap.putInt("width", box?.width() ?: 0)
                lineMap.putInt("top", box?.top ?: 0)
                lineMap.putInt("left", box?.left ?: 0)
                linesArray.pushMap(lineMap)
              }
            }
            result.putArray("lines", linesArray)
            recognizer.close()
            promise.resolve(result)
          } catch (err: Exception) {
            recognizer.close()
            promise.reject("OCR_PARSE_ERROR", err.message, err)
          }
        }
        .addOnFailureListener { err ->
          recognizer.close()
          promise.reject("OCR_PROCESS_ERROR", err.message, err)
        }
    } catch (err: Exception) {
      promise.reject("OCR_INIT_ERROR", err.message, err)
    }
  }

  companion object {
    const val NAME = "MediTrackOcr"
  }
}
`;

const OCR_PACKAGE_KOTLIN = `package com.meditrack.app

import com.facebook.react.BaseReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.module.model.ReactModuleInfo
import com.facebook.react.module.model.ReactModuleInfoProvider

class MediTrackOcrPackage : BaseReactPackage() {
  override fun getModule(name: String, reactContext: ReactApplicationContext): NativeModule? {
    return if (name == MediTrackOcrModule.NAME) {
      MediTrackOcrModule(reactContext)
    } else {
      null
    }
  }

  override fun getReactModuleInfoProvider(): ReactModuleInfoProvider {
    return ReactModuleInfoProvider {
      mapOf(
        MediTrackOcrModule.NAME to ReactModuleInfo(
          MediTrackOcrModule.NAME,
          MediTrackOcrModule::class.java.name,
          false,
          false,
          false,
          false
        )
      )
    }
  }
}
`;

function withOcrBuildGradle(config) {
  return withAppBuildGradle(config, (cfg) => {
    if (cfg.modResults.language === 'groovy') {
      const depLine = "implementation 'com.google.mlkit:text-recognition:16.0.1'";
      if (!cfg.modResults.contents.includes('com.google.mlkit:text-recognition')) {
        cfg.modResults.contents = cfg.modResults.contents.replace(
          /dependencies\s*\{/,
          `dependencies {\n    ${depLine}`
        );
      }
    }
    return cfg;
  });
}

function withOcrMainApplication(config) {
  return withMainApplication(config, (cfg) => {
    let contents = cfg.modResults.contents;
    if (contents.includes('MediTrackOcrPackage()')) {
      return cfg;
    }

    if (/PackageList\(this\)\.packages\.apply\s*\{/.test(contents)) {
      contents = contents.replace(
        /PackageList\(this\)\.packages\.apply\s*\{/,
        'PackageList(this).packages.apply {\n              add(MediTrackOcrPackage())'
      );
    } else if (/PackageList\(this\)\.packages/.test(contents)) {
      contents = contents.replace(
        /PackageList\(this\)\.packages/,
        'PackageList(this).packages.apply {\n              add(MediTrackOcrPackage())\n            }'
      );
    }

    cfg.modResults.contents = contents;
    return cfg;
  });
}

function withOcrKotlinSources(config) {
  return withDangerousMod(config, [
    'android',
    async (cfg) => {
      const targetDir = path.join(
        cfg.modRequest.platformProjectRoot,
        'app',
        'src',
        'main',
        'java',
        'com',
        'meditrack',
        'app'
      );
      fs.mkdirSync(targetDir, { recursive: true });
      fs.writeFileSync(path.join(targetDir, 'MediTrackOcrModule.kt'), OCR_MODULE_KOTLIN, 'utf8');
      fs.writeFileSync(path.join(targetDir, 'MediTrackOcrPackage.kt'), OCR_PACKAGE_KOTLIN, 'utf8');
      return cfg;
    },
  ]);
}

module.exports = function withMediTrackOcr(config) {
  config = withOcrBuildGradle(config);
  config = withOcrMainApplication(config);
  config = withOcrKotlinSources(config);
  return config;
};
