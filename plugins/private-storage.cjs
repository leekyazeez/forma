const { withAppDelegate } = require("expo/config-plugins");

// Expo SQLite and progress-photos both live below Documents. Apply the
// exclusion on every launch before React Native creates or opens either.
module.exports = config => withAppDelegate(config, config => {
  const file = config.modResults;
  if (file.contents.includes("// Forma private storage")) return config;
  const launch = /didFinishLaunchingWithOptions[^{}]*?->\s*Bool\s*\{/;
  if (file.language !== "swift" || !launch.test(file.contents)) {
    throw new Error("Review Forma's iOS backup exclusion for this AppDelegate template.");
  }
  file.contents = file.contents.replace(launch, `$&
    // Forma private storage
    do {
      var documents = try FileManager.default.url(for: .documentDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
      var flags = URLResourceValues()
      flags.isExcludedFromBackup = true
      try documents.setResourceValues(flags)
    } catch {
      return false
    }
`);
  return config;
});
