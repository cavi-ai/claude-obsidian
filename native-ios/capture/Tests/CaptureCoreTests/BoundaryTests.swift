import XCTest
@testable import CaptureCore

// Pure URL and filesystem boundaries. These do not prove an iOS share works.
final class BoundaryTests: XCTestCase {
    func testShareURLRejectsCredentialsAndLookalikeDomains() throws {
        for raw in ["https://reddit.com.evil.test/r/a/s/b", "https://u:p@reddit.com/r/a/s/b", "file:///etc/passwd", "http://reddit.com/r/a/s/b"] {
            XCTAssertThrowsError(try RedditURL.shared(raw))
        }
        XCTAssertEqual(try RedditURL.shared("https://www.reddit.com/r/Anthropic/s/abc").host, "www.reddit.com")
    }

    func testCanonicalURLNamesOnlyThePost() throws {
        let source = try RedditURL.shared("https://www.reddit.com/r/Anthropic/comments/abc123/title/comment456/?share_id=x")
        XCTAssertEqual(RedditURL.canonicalPost(source)?.absoluteString, "https://www.reddit.com/r/Anthropic/comments/abc123/title/")
    }

    func testDestinationRejectsTraversalAndHiddenConfigurationFolders() throws {
        for folder in ["../outside", "/absolute", "Clippings/../../other", ".obsidian/plugins", "Clippings\\outside", "Clippings//nested"] {
            XCTAssertThrowsError(try CaptureConfiguration(inboxFolder: folder))
        }
        XCTAssertEqual(try CaptureConfiguration(inboxFolder: "Sources/Inbox").inboxFolder, "Sources/Inbox")
    }

    func testExclusiveWritesPreserveExistingNotes() throws {
        let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try FileManager.default.createDirectory(at: root, withIntermediateDirectories: true)
        defer { try? FileManager.default.removeItem(at: root) }
        let post = CapturedPost(id: "abc123", title: "A post", author: "author", url: URL(string: "https://www.reddit.com/r/a/comments/abc123/post/")!, markdown: "Actual post text.")
        let first = try VaultCaptureWriter.save(post, in: root)
        let bytes = try Data(contentsOf: first)
        let second = try VaultCaptureWriter.save(post, in: root)
        XCTAssertNotEqual(first, second)
        XCTAssertEqual(try Data(contentsOf: first), bytes)
        XCTAssertEqual(try Data(contentsOf: second), bytes)
    }

    func testSharedPostIsSavedInConfiguredInboxWithoutReplies() throws {
        let vault = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try FileManager.default.createDirectory(at: vault, withIntermediateDirectories: true)
        defer { try? FileManager.default.removeItem(at: vault) }
        let profile = try CaptureConfiguration(inboxFolder: "Sources/Inbox")
        try JSONEncoder().encode(profile).write(to: vault.appendingPathComponent(CaptureConfiguration.filename))
        let feed = """
        <feed xmlns="http://www.w3.org/2005/Atom">
          <entry><id>t1_reply</id><title>Reply</title><content>Unrelated reply</content></entry>
          <entry><id>t3_abc123</id><title>Field notes</title><author><name>/u/example</name></author>
            <content type="html">&lt;div class="md"&gt;&lt;p&gt;First paragraph.&lt;/p&gt;&lt;p&gt;Second paragraph.&lt;/p&gt;&lt;/div&gt;</content>
          </entry>
        </feed>
        """
        let shared = try RedditURL.shared("https://www.reddit.com/r/example/comments/abc123/field_notes/reply/")
        let source = try XCTUnwrap(RedditURL.canonicalPost(shared))
        let post = try AtomPostReader.read(Data(feed.utf8), postID: RedditURL.postID(source), url: source)
        let saved = try VaultCaptureWriter.save(post, in: vault)
        XCTAssertEqual(saved.path, vault.resolvingSymlinksInPath().appendingPathComponent("Sources/Inbox/Field notes.md").path)
        XCTAssertEqual(post.url, source)
        let text = try String(contentsOf: saved, encoding: .utf8)
        XCTAssertTrue(text.contains("reddit:abc123"))
        XCTAssertTrue(text.contains("First paragraph.\n\n"))
        XCTAssertTrue(text.contains("Second paragraph."))
        XCTAssertFalse(text.contains("Unrelated reply"))
    }
}
