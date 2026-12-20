import Foundation
import Darwin

public enum VaultCaptureWriter {
    public static func save(_ post: CapturedPost, in selectedVault: URL) throws -> URL {
        let root = selectedVault.resolvingSymlinksInPath().standardizedFileURL
        let configuration = try CaptureConfiguration.load(in: root)
        var folder = root
        for part in configuration.inboxFolder.split(separator: "/") {
            folder.appendPathComponent(String(part), isDirectory: true)
            if FileManager.default.fileExists(atPath: folder.path) {
                let values = try folder.resourceValues(forKeys: [.isSymbolicLinkKey, .isDirectoryKey])
                guard values.isSymbolicLink != true, values.isDirectory == true else { throw CaptureError.unsafeDestination }
            }
        }
        guard folder.resolvingSymlinksInPath().path.hasPrefix(root.path + "/") else { throw CaptureError.unsafeDestination }
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let title = safeFilename(post.title)
        let body = try note(post)
        let data = Data(body.utf8)
        let temporary = folder.appendingPathComponent(".companion-capture-\(UUID().uuidString).tmp")
        defer { try? FileManager.default.removeItem(at: temporary) }
        try data.write(to: temporary, options: .atomic)
        // Verify the file before publishing it. The rename moves these same bytes
        // into place without leaving a fallible read after the commit.
        guard try Data(contentsOf: temporary) == data else { throw CaptureError.writeFailed("The saved file did not match the captured post.") }
        for suffix in 1...10_000 {
            let name = suffix == 1 ? title : "\(title) \(suffix)"
            let target = folder.appendingPathComponent(name + ".md")
            // Exclusive atomic publication: an existing user note is never replaced.
            if renamex_np(temporary.path, target.path, UInt32(RENAME_EXCL)) == 0 {
                return target
            }
            if errno != EEXIST { throw POSIXError(POSIXErrorCode(rawValue: errno) ?? .EIO) }
        }
        throw CaptureError.writeFailed("Too many notes have the same title.")
    }

    private static func note(_ post: CapturedPost) throws -> String {
        guard !post.markdown.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty,
              RedditURL.canonicalPost(post.url) != nil else { throw CaptureError.unreadablePost }
        func quote(_ text: String) throws -> String { String(decoding: try JSONEncoder().encode(text), as: UTF8.self) }
        return try ["---", "type: article", "title: " + quote(post.title), "source: " + quote(post.url.absoluteString),
                    "author: " + quote(post.author), "site: Reddit", "source_id: " + quote("reddit:" + post.id),
                    "capture_method: companion-native", "tags: [source]", "---", "", post.markdown, ""].joined(separator: "\n")
    }

    private static func safeFilename(_ title: String) -> String {
        let forbidden = CharacterSet(charactersIn: "/\\:*?\"<>|\n\r").union(.controlCharacters)
        let cleaned = title.components(separatedBy: forbidden).joined(separator: " ")
            .split(whereSeparator: \.isWhitespace).joined(separator: " ")
            .trimmingCharacters(in: CharacterSet(charactersIn: ". "))
        var result = ""
        for character in cleaned {
            if (result + String(character)).utf8.count > 120 { break }
            result.append(character)
        }
        return result.isEmpty ? "Reddit post" : result
    }
}
