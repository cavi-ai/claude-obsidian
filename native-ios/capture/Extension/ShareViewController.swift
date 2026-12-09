import UIKit
import UniformTypeIdentifiers
import CaptureCore

@MainActor final class ShareViewController: UIViewController, UIDocumentPickerDelegate {
    private let bookmarkKey = "captureVaultBookmark"
    private let status = UILabel()
    private let detail = UILabel()
    private let spinner = UIActivityIndicatorView(style: .large)
    private let retry = UIButton(type: .system)
    private let chooseVault = UIButton(type: .system)
    private var started = false
    private var task: Task<Void, Never>?
    private var source: URL?
    private var captured: CapturedPost?
    private var vault: URL?

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemBackground
        status.font = .preferredFont(forTextStyle: .title2)
        status.numberOfLines = 0
        detail.font = .preferredFont(forTextStyle: .body)
        detail.numberOfLines = 0
        detail.textColor = .secondaryLabel
        retry.setTitle("Retry capture", for: .normal)
        retry.addAction(UIAction { [weak self] _ in self?.beginCapture() }, for: .touchUpInside)
        chooseVault.setTitle("Choose vault folder", for: .normal)
        chooseVault.addAction(UIAction { [weak self] _ in self?.pickVault() }, for: .touchUpInside)
        let cancel = UIButton(type: .system)
        cancel.setTitle("Cancel", for: .normal)
        cancel.addAction(UIAction { [weak self] _ in
            self?.task?.cancel()
            self?.extensionContext?.cancelRequest(withError: NSError(domain: NSCocoaErrorDomain, code: NSUserCancelledError))
        }, for: .touchUpInside)
        let stack = UIStackView(arrangedSubviews: [spinner, status, detail, retry, chooseVault, cancel])
        stack.axis = .vertical; stack.spacing = 20
        stack.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(stack)
        NSLayoutConstraint.activate([
            stack.leadingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.leadingAnchor, constant: 24),
            stack.trailingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.trailingAnchor, constant: -24),
            stack.centerYAnchor.constraint(equalTo: view.safeAreaLayoutGuide.centerYAnchor),
        ])
        retry.isHidden = true; chooseVault.isHidden = true
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        guard !started else { return }
        started = true
        beginCapture()
    }

    private func beginCapture() {
        task?.cancel()
        retry.isHidden = true; chooseVault.isHidden = true
        spinner.startAnimating()
        status.text = "Reading shared post…"; detail.text = nil
        task = Task { [weak self] in
            guard let self else { return }
            do {
                if source == nil { source = try await sharedURL() }
                guard let source else { throw CaptureError.missingURL }
                detail.text = source.absoluteString
                if captured == nil { captured = try await RedditCapture().capture(source) }
                try Task.checkCancellation()
                if vault == nil { vault = try resolveVault() }
                guard vault != nil else { pickVault(); return }
                try saveCapture()
            } catch is CancellationError {
                spinner.stopAnimating()
            } catch {
                spinner.stopAnimating()
                status.text = "Capture could not be confirmed"
                detail.text = error.localizedDescription
                retry.isHidden = false
                chooseVault.isHidden = false
            }
        }
    }

    private func sharedURL() async throws -> URL {
        let providers = (extensionContext?.inputItems as? [NSExtensionItem] ?? []).flatMap { $0.attachments ?? [] }
        var values = Set<String>()
        for provider in providers where provider.hasItemConformingToTypeIdentifier(UTType.url.identifier) {
            if let raw = try await load(provider, type: UTType.url.identifier) { values.insert(try RedditURL.shared(raw).absoluteString) }
        }
        if values.isEmpty {
            let detector = try NSDataDetector(types: NSTextCheckingResult.CheckingType.link.rawValue)
            for provider in providers where provider.hasItemConformingToTypeIdentifier(UTType.plainText.identifier) {
                guard let text = try await load(provider, type: UTType.plainText.identifier), text.utf8.count <= 32_768 else { continue }
                for match in detector.matches(in: text, range: NSRange(text.startIndex..., in: text)) {
                    if let url = match.url, RedditURL.isFirstParty(url) { values.insert(url.absoluteString) }
                }
            }
        }
        guard values.count <= 1 else { throw CaptureError.ambiguousURL }
        guard let raw = values.first else { throw CaptureError.missingURL }
        return try RedditURL.shared(raw)
    }

    private func load(_ provider: NSItemProvider, type: String) async throws -> String? {
        try await withCheckedThrowingContinuation { continuation in
            provider.loadItem(forTypeIdentifier: type, options: nil) { item, error in
                if let error { continuation.resume(throwing: error); return }
                if let url = item as? URL { continuation.resume(returning: url.absoluteString) }
                else if let text = item as? String { continuation.resume(returning: text) }
                else if let data = item as? Data { continuation.resume(returning: String(data: data, encoding: .utf8)) }
                else { continuation.resume(returning: nil) }
            }
        }
    }

    private func resolveVault() throws -> URL? {
        guard let data = UserDefaults.standard.data(forKey: bookmarkKey) else { return nil }
        var stale = false
        let url = try URL(resolvingBookmarkData: data, options: [], relativeTo: nil, bookmarkDataIsStale: &stale)
        // A false result does not revoke existing or implicit access. Let the
        // coordinated file operation report an actual access failure.
        let scoped = url.startAccessingSecurityScopedResource()
        defer { if scoped { url.stopAccessingSecurityScopedResource() } }
        if stale, let refreshed = try? url.bookmarkData(options: [], includingResourceValuesForKeys: nil, relativeTo: nil) {
            UserDefaults.standard.set(refreshed, forKey: bookmarkKey)
        }
        return url
    }

    private func pickVault() {
        spinner.stopAnimating()
        status.text = "Allow access to your Obsidian vault"
        detail.text = "Choose the vault folder. This permission is remembered for future captures."
        let picker = UIDocumentPickerViewController(forOpeningContentTypes: [.folder], asCopy: false)
        picker.allowsMultipleSelection = false
        picker.delegate = self
        present(picker, animated: true)
    }

    func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        guard let selected = urls.first else {
            status.text = "Vault access was not granted"; chooseVault.isHidden = false; return
        }
        let scoped = selected.startAccessingSecurityScopedResource()
        defer { if scoped { selected.stopAccessingSecurityScopedResource() } }
        do {
            // Require an actual vault or a Companion-exported capture profile.
            guard FileManager.default.fileExists(atPath: selected.appendingPathComponent(".obsidian").path)
                    || FileManager.default.fileExists(atPath: selected.appendingPathComponent(CaptureConfiguration.filename).path) else { throw CaptureError.unsafeDestination }
            let data = try selected.bookmarkData(options: [], includingResourceValuesForKeys: nil, relativeTo: nil)
            UserDefaults.standard.set(data, forKey: bookmarkKey)
            vault = selected
            beginCapture()
        } catch {
            status.text = "Choose your Obsidian vault folder"
            detail.text = error.localizedDescription
            chooseVault.isHidden = false
        }
    }

    func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
        extensionContext?.cancelRequest(withError: NSError(domain: NSCocoaErrorDomain, code: NSUserCancelledError))
    }

    private func saveCapture() throws {
        guard let captured, let vault else { throw CaptureError.unsafeDestination }
        let scoped = vault.startAccessingSecurityScopedResource()
        defer { if scoped { vault.stopAccessingSecurityScopedResource() } }
        spinner.startAnimating(); status.text = "Saving post…"
        var result: Result<URL, Error> = .failure(CaptureError.unsafeDestination)
        var coordinationError: NSError?
        NSFileCoordinator().coordinate(writingItemAt: vault, options: .forMerging, error: &coordinationError) { coordinated in
            result = Result { try VaultCaptureWriter.save(captured, in: coordinated) }
        }
        if let coordinationError { throw coordinationError }
        let saved = try result.get()
        spinner.stopAnimating(); status.text = "Post saved"; detail.text = saved.lastPathComponent
        extensionContext?.completeRequest(returningItems: nil)
    }
}
