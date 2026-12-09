import Foundation
import SwiftSoup

private final class RedirectPolicy: NSObject, URLSessionTaskDelegate, @unchecked Sendable {
    func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse,
                    newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) {
        completionHandler(request.url.map(RedditURL.isFirstParty) == true ? request : nil)
    }
}

public actor RedditCapture {
    private let session: URLSession
    public init() {
        let configuration = URLSessionConfiguration.ephemeral
        configuration.httpShouldSetCookies = false
        configuration.httpCookieStorage = nil
        configuration.urlCredentialStorage = nil
        configuration.timeoutIntervalForRequest = 12
        configuration.timeoutIntervalForResource = 20
        session = URLSession(configuration: configuration, delegate: RedirectPolicy(), delegateQueue: nil)
    }
    deinit { session.invalidateAndCancel() }

    public func capture(_ shared: URL) async throws -> CapturedPost {
        guard RedditURL.isFirstParty(shared) else { throw CaptureError.invalidURL }
        let canonical: URL
        if let direct = RedditURL.canonicalPost(shared) { canonical = direct }
        else {
            let (data, finalURL) = try await read(shared, accept: "text/html")
            let document = try SwiftSoup.parse(String(decoding: data, as: UTF8.self), finalURL.absoluteString)
            var candidates = [finalURL]
            for (selector, attribute) in [("link[rel=canonical]", "href"), ("meta[property=og:url]", "content"), ("shreddit-post[permalink]", "permalink")] {
                if let value = try document.select(selector).first()?.attr(attribute), let url = URL(string: value, relativeTo: finalURL)?.absoluteURL { candidates.append(url) }
            }
            for form in try document.select("form").array() where !(try form.select("input[name=js_challenge]").isEmpty()) {
                if let url = URL(string: try form.attr("action"), relativeTo: finalURL)?.absoluteURL { candidates.append(url) }
            }
            guard let post = candidates.compactMap(RedditURL.canonicalPost).first else { throw CaptureError.unsupportedPost }
            canonical = post
        }
        let id = try RedditURL.postID(canonical)
        let feed = canonical.appendingPathComponent(".rss")
        let (data, _) = try await read(feed, accept: "application/atom+xml, application/xml")
        return try AtomPostReader.read(data, postID: id, url: canonical)
    }

    private func read(_ url: URL, accept: String) async throws -> (Data, URL) {
        var request = URLRequest(url: url)
        request.setValue("CompanionCapture/0.1 (+https://github.com/cavi-ai/claude-obsidian)", forHTTPHeaderField: "User-Agent")
        request.setValue(accept, forHTTPHeaderField: "Accept")
        let (bytes, response) = try await session.bytes(for: request)
        guard let response = response as? HTTPURLResponse, let final = response.url, RedditURL.isFirstParty(final) else { throw CaptureError.invalidURL }
        guard (200..<300).contains(response.statusCode) else { throw CaptureError.network(response.statusCode) }
        let maximum = 2 * 1024 * 1024
        guard response.expectedContentLength <= maximum else { throw CaptureError.responseTooLarge }
        var data = Data()
        for try await byte in bytes {
            guard data.count < maximum else { throw CaptureError.responseTooLarge }
            data.append(byte)
        }
        try Task.checkCancellation()
        return (data, final)
    }
}
