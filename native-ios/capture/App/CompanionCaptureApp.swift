import SwiftUI

@main struct CompanionCaptureApp: App {
    var body: some Scene {
        WindowGroup {
            NavigationStack {
                VStack(alignment: .leading, spacing: 20) {
                    Image(systemName: "square.and.arrow.down").font(.system(size: 42)).foregroundStyle(.tint)
                    Text("Save Reddit posts to your vault").font(.largeTitle.bold())
                    Text("In Reddit, share a post and choose Companion Capture. The post is saved without its comments.")
                    Text("On the first capture, allow access to your Obsidian vault folder. Companion remembers that permission for later shares.")
                    Text("Your inbox folder follows Companion’s settings in Obsidian. No Share Location or template configuration is needed.")
                        .foregroundStyle(.secondary)
                    Spacer()
                }
                .padding(28)
                .navigationTitle("Companion Capture")
            }
        }
    }
}
