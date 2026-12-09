import Foundation

public enum CaptureError: Error, LocalizedError {
    case invalidURL, missingURL, ambiguousURL, unsupportedPost, unreadablePost, unsafeDestination, responseTooLarge
    case network(Int), invalidFeed, destinationDisabled, writeFailed(String)
    public var errorDescription: String? {
        switch self {
        case .invalidURL: "Share an HTTPS Reddit post link without account credentials."
        case .missingURL: "This share contains no Reddit post link."
        case .ambiguousURL: "Share one Reddit post at a time."
        case .unsupportedPost: "The shared link did not resolve to a Reddit post."
        case .unreadablePost: "Reddit returned no readable post. No empty clipping was saved."
        case .unsafeDestination: "The capture destination must be a folder inside the selected vault."
        case .responseTooLarge: "The post exceeds the capture size limit."
        case .network(let status): "Reddit could not be read (HTTP \(status))."
        case .invalidFeed: "Reddit returned an invalid feed instead of the requested post."
        case .destinationDisabled: "The source inbox is disabled in Companion’s Obsidian settings."
        case .writeFailed(let detail): "The capture could not be confirmed: \(detail)"
        }
    }
}

public enum RedditURL {
    public static func isFirstParty(_ url: URL) -> Bool {
        guard url.scheme == "https", url.user == nil, url.password == nil, url.port == nil || url.port == 443,
              let host = url.host?.lowercased() else { return false }
        return host == "redd.it" || host == "reddit.com" || host.hasSuffix(".reddit.com")
    }

    public static func shared(_ raw: String) throws -> URL {
        guard raw.utf8.count <= 8192, let url = URL(string: raw.trimmingCharacters(in: .whitespacesAndNewlines)),
              isFirstParty(url) else { throw CaptureError.invalidURL }
        return url
    }

    public static func canonicalPost(_ url: URL) -> URL? {
        guard isFirstParty(url) else { return nil }
        let parts = url.path.split(separator: "/").map(String.init)
        guard parts.count >= 4, parts[0] == "r", parts[2] == "comments",
              parts[1].range(of: "^[A-Za-z0-9_]+$", options: .regularExpression) != nil,
              parts[3].range(of: "^[A-Za-z0-9]+$", options: .regularExpression) != nil else { return nil }
        var components = URLComponents()
        components.scheme = "https"; components.host = "www.reddit.com"
        components.path = "/" + parts.prefix(5).joined(separator: "/") + "/"
        return components.url
    }

    public static func postID(_ url: URL) throws -> String {
        guard let canonical = canonicalPost(url) else { throw CaptureError.unsupportedPost }
        return String(canonical.path.split(separator: "/")[3])
    }
}

public struct CaptureConfiguration: Codable, Sendable {
    public static let filename = ".companion-capture.json"
    public let version: Int
    public let inboxFolder: String
    public let enabled: Bool?

    public init(inboxFolder: String = "Clippings") throws {
        let parts = inboxFolder.split(separator: "/", omittingEmptySubsequences: false)
        guard !parts.isEmpty, !inboxFolder.contains("\\"),
              !inboxFolder.unicodeScalars.contains(where: CharacterSet.controlCharacters.contains),
              parts.allSatisfy({ !$0.isEmpty && !$0.hasPrefix(".") && $0 != ".." }) else { throw CaptureError.unsafeDestination }
        self.version = 1; self.inboxFolder = inboxFolder; self.enabled = true
    }

    public static func load(in vault: URL) throws -> CaptureConfiguration {
        let path = vault.appendingPathComponent(filename)
        guard FileManager.default.fileExists(atPath: path.path) else { return try CaptureConfiguration() }
        guard try path.resourceValues(forKeys: [.isSymbolicLinkKey]).isSymbolicLink != true else { throw CaptureError.unsafeDestination }
        let attributes = try FileManager.default.attributesOfItem(atPath: path.path)
        guard (attributes[.size] as? NSNumber)?.intValue ?? Int.max <= 16_384 else { throw CaptureError.unsafeDestination }
        let decoded = try JSONDecoder().decode(Self.self, from: Data(contentsOf: path))
        guard decoded.version == 1 else { throw CaptureError.unsafeDestination }
        guard decoded.enabled != false else { throw CaptureError.destinationDisabled }
        return try CaptureConfiguration(inboxFolder: decoded.inboxFolder)
    }
}

public struct CapturedPost: Sendable {
    public let id: String
    public let title: String
    public let author: String
    public let url: URL
    public let markdown: String
    public init(id: String, title: String, author: String, url: URL, markdown: String) {
        self.id = id; self.title = title; self.author = author; self.url = url; self.markdown = markdown
    }
}
