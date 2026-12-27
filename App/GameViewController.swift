import CoreMotion
import UIKit
import WebKit

/// Affiche le jeu en plein écran et lui donne accès à l'inclinaison, aux vibrations et à la sauvegarde.
final class GameViewController: UIViewController {
    private static let saveKey = "tournee-turbo-save"
    private static let startURL = URL(string: "\(BundleSchemeHandler.scheme)://local/index.html")!

    private var webView: WKWebView!
    private let motion = CMMotionManager()
    private var tiltEnabled = false
    private let impacts: [String: UIImpactFeedbackGenerator] = [
        "medium": UIImpactFeedbackGenerator(style: .medium),
        "heavy": UIImpactFeedbackGenerator(style: .heavy)
    ]
    private let notices = UINotificationFeedbackGenerator()

    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { false }
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { .all }

    override func viewDidLoad() {
        super.viewDidLoad()
        let background = UIColor(red: 0.165, green: 0.075, blue: 0.039, alpha: 1)
        view.backgroundColor = background

        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(BundleSchemeHandler(), forURLScheme: BundleSchemeHandler.scheme)
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.preferences.isTextInteractionEnabled = false
        config.userContentController.add(WeakHandler(self), name: "jeu")
        installBootScript(in: config.userContentController)

        webView = WKWebView(frame: view.bounds, configuration: config)
        webView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        webView.isOpaque = false
        webView.backgroundColor = background
        webView.scrollView.backgroundColor = background
        webView.scrollView.isScrollEnabled = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.navigationDelegate = self
        view.addSubview(webView)
        webView.load(URLRequest(url: Self.startURL))

        let center = NotificationCenter.default
        center.addObserver(self, selector: #selector(willResign), name: UIApplication.willResignActiveNotification, object: nil)
        center.addObserver(self, selector: #selector(didActivate), name: UIApplication.didBecomeActiveNotification, object: nil)
        UIApplication.shared.isIdleTimerDisabled = true
    }

    /// Transmet la sauvegarde au jeu avant qu'il ne démarre.
    private func installBootScript(in controller: WKUserContentController) {
        controller.removeAllUserScripts()
        let saved = UserDefaults.standard.string(forKey: Self.saveKey) ?? "null"
        controller.addUserScript(WKUserScript(source: "window.NATIVE = { save: \(saved) };",
                                              injectionTime: .atDocumentStart, forMainFrameOnly: true))
    }

    @objc private func willResign() {
        webView.evaluateJavaScript("window.nativePause && window.nativePause()", completionHandler: nil)
        motion.stopDeviceMotionUpdates()
    }

    @objc private func didActivate() {
        webView.evaluateJavaScript("window.nativeResume && window.nativeResume()", completionHandler: nil)
        if tiltEnabled { startTilt() }
    }

    private func startTilt() {
        guard motion.isDeviceMotionAvailable, !motion.isDeviceMotionActive else { return }
        motion.deviceMotionUpdateInterval = 1.0 / 60.0
        motion.startDeviceMotionUpdates(to: .main) { [weak self] data, _ in
            guard let self, let gravity = data?.gravity else { return }
            // Composante de la gravité le long du bord horizontal de l'écran : l'iPhone se tourne comme un volant
            let side: Double
            switch self.view.window?.windowScene?.interfaceOrientation {
            case .landscapeRight: side = -gravity.y
            case .landscapeLeft: side = gravity.y
            case .portraitUpsideDown: side = -gravity.x
            default: side = gravity.x
            }
            let dead = 0.03
            let value = abs(side) < dead ? 0 : (abs(side) - dead) / 0.40 * (side < 0 ? -1 : 1)
            let steer = max(-1, min(1, value))
            self.webView.evaluateJavaScript("window.nativeTilt && window.nativeTilt(\(steer))", completionHandler: nil)
        }
    }

    fileprivate func receive(_ body: Any) {
        guard let message = body as? [String: Any], let type = message["t"] as? String else { return }
        switch type {
        case "save":
            guard let json = message["v"] as? String, let data = json.data(using: .utf8),
                  (try? JSONSerialization.jsonObject(with: data)) is [String: Any] else { return }
            UserDefaults.standard.set(json, forKey: Self.saveKey)
            // Le changement de carte recharge la page : elle doit retrouver la dernière sauvegarde
            installBootScript(in: webView.configuration.userContentController)
        case "tilt":
            tiltEnabled = message["on"] as? Bool ?? false
            if tiltEnabled { startTilt() } else { motion.stopDeviceMotionUpdates() }
        case "hap":
            switch message["k"] as? String {
            case "success": notices.notificationOccurred(.success)
            case "warning": notices.notificationOccurred(.warning)
            case let kind?: impacts[kind]?.impactOccurred()
            default: break
            }
        default:
            break
        }
    }
}

extension GameViewController: WKNavigationDelegate {
    /// iOS peut fermer le moteur web s'il manque de mémoire : on relance alors le jeu avec la dernière sauvegarde.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        motion.stopDeviceMotionUpdates()
        installBootScript(in: webView.configuration.userContentController)
        webView.load(URLRequest(url: Self.startURL))
    }
}

/// Évite que le contrôleur de scripts ne retienne l'écran en mémoire.
private final class WeakHandler: NSObject, WKScriptMessageHandler {
    private weak var owner: GameViewController?

    init(_ owner: GameViewController) {
        self.owner = owner
        super.init()
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        owner?.receive(message.body)
    }
}
