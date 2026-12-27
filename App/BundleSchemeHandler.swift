import Foundation
import WebKit

/// Sert les fichiers du dossier « www » embarqué : le jeu fonctionne entièrement hors ligne.
final class BundleSchemeHandler: NSObject, WKURLSchemeHandler {
    static let scheme = "tournee"

    private let root = Bundle.main.resourceURL!.appendingPathComponent("www", isDirectory: true).standardizedFileURL
    private let types = [
        "html": "text/html; charset=utf-8", "js": "text/javascript; charset=utf-8",
        "woff2": "font/woff2", "jpg": "image/jpeg", "png": "image/png", "txt": "text/plain; charset=utf-8"
    ]

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else {
            task.didFailWithError(URLError(.badURL))
            return
        }
        let file = root.appendingPathComponent(url.path).standardizedFileURL
        guard file.path.hasPrefix(root.path + "/"), let data = try? Data(contentsOf: file),
              let response = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: [
                  "Content-Type": types[file.pathExtension] ?? "application/octet-stream",
                  "Content-Length": String(data.count),
                  "Access-Control-Allow-Origin": "*"
              ]) else {
            task.didFailWithError(URLError(.fileDoesNotExist))
            return
        }
        task.didReceive(response)
        task.didReceive(data)
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}
