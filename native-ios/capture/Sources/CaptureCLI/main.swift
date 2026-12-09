import Foundation
import CaptureCore

@main struct CaptureCLI {
    static func main() async {
        do {
            let arguments = CommandLine.arguments
            guard arguments.count == 3 else {
                print("Usage: companion-capture <reddit-post-url> <vault-folder>")
                exit(2)
            }
            let url = try RedditURL.shared(arguments[1])
            let post = try await RedditCapture().capture(url)
            let saved = try VaultCaptureWriter.save(post, in: URL(fileURLWithPath: arguments[2], isDirectory: true))
            print("Saved: \(saved.path)\nTitle: \(post.title)\nPost ID: \(post.id)\nPost characters: \(post.markdown.count)")
        } catch {
            fputs("Capture failed: \(error.localizedDescription)\n", stderr)
            exit(1)
        }
    }
}
