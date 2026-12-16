const fs = require('fs');
const path = require('path');
const { withDangerousMod, withGradleProperties } = require('expo/config-plugins');

const GRADLE_WRAPPER_URL = 'https\\://services.gradle.org/distributions/gradle-9.9.4-bin.zip';

function upsertGradleProperty(props, key, value) {
  const idx = props.findIndex((item) => item.type === 'property' && item.key === key);
  if (idx >= 0) {
    props[idx].value = value;
  } else {
    props.push({ type: 'property', key, value });
  }
}

function withOptimizedGradleProperties(config) {
  return withGradleProperties(config, (cfg) => {
    upsertGradleProperty(cfg.modResults, 'org.gradle.workers.max', '2');
    upsertGradleProperty(
      cfg.modResults,
      'org.gradle.jvmargs',
      '-Xmx3072m -XX:MaxMetaspaceSize=768m -Dfile.encoding=UTF-8'
    );
    upsertGradleProperty(cfg.modResults, 'reactNativeArchitectures', 'arm64-v8a,armeabi-v7a');
    return cfg;
  });
}

function withGradle994Wrapper(config) {
  return withDangerousMod(config, [
    'android',
    async (cfg) => {
      const wrapperPath = path.join(
        cfg.modRequest.platformProjectRoot,
        'gradle',
        'wrapper',
        'gradle-wrapper.properties'
      );
      if (fs.existsSync(wrapperPath)) {
        let content = fs.readFileSync(wrapperPath, 'utf8');
        content = content.replace(
          /^distributionUrl=.*$/m,
          `distributionUrl=${GRADLE_WRAPPER_URL}`
        );
        fs.writeFileSync(wrapperPath, content, 'utf8');
      }
      return cfg;
    },
  ]);
}

module.exports = function withGradleSecurityFix(config) {
  config = withOptimizedGradleProperties(config);
  config = withGradle994Wrapper(config);
  return config;
};
