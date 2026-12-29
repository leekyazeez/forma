const { withAppDelegate } = require("expo/config-plugins");

// UIKit can snapshot before the JS AppState event crosses the bridge.
module.exports = config => withAppDelegate(config, config => {
  const file = config.modResults;
  if (file.contents.includes("formaCovers")) return config;
  const declaration = /class AppDelegate[^{}]*\{/;
  const launch = /didFinishLaunchingWithOptions[^{}]*?->\s*Bool\s*\{/;
  if (file.language !== "swift" || !declaration.test(file.contents) || !launch.test(file.contents)) {
    throw new Error("Review Forma's privacy cover for this AppDelegate template.");
  }
  file.contents = "import UIKit\n" + file.contents.replace(declaration, `$&
  private var formaCovers: [UIView] = []

  @objc private func coverForma(_ note: Notification) {
    guard UserDefaults.standard.bool(forKey: "FormaPrivacy"),
          let scene = note.object as? UIWindowScene else { return }
    for window in scene.windows where !window.isHidden && window.windowLevel == .normal {
      let cover = UIView(frame: window.bounds)
      cover.autoresizingMask = [.flexibleWidth, .flexibleHeight]
      cover.backgroundColor = .systemBackground
      window.addSubview(cover)
      formaCovers.append(cover)
    }
  }

  @objc private func uncoverForma(_ note: Notification) {
    formaCovers.removeAll { cover in
      guard cover.window == nil || cover.window?.windowScene === (note.object as? UIWindowScene) else { return false }
      cover.removeFromSuperview()
      return true
    }
  }
`).replace(launch, `$&
    NotificationCenter.default.addObserver(self, selector: #selector(coverForma(_:)), name: UIScene.willDeactivateNotification, object: nil)
    NotificationCenter.default.addObserver(self, selector: #selector(uncoverForma(_:)), name: UIScene.didActivateNotification, object: nil)
`);
  return config;
});
