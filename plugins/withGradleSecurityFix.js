const { withGradleProperties } = require('expo/config-plugins');

function upsertGradleProperty(props, key, value) {
  const idx = props.findIndex((item) => item.type === 'property' && item.key === key);
  if (idx >= 0) {
    props[idx].value = value;
  } else {
    props.push({ type: 'property', key, value });
  }
}

module.exports = function withGradleSecurityFix(config) {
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
};
