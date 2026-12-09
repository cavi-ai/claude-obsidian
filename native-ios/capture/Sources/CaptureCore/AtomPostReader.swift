import Foundation
#if canImport(FoundationXML)
import FoundationXML
#endif
import SwiftSoup

final class AtomPostReader: NSObject, XMLParserDelegate {
    private let wanted: String
    private var inEntry = false
    private var path: [String] = []
    private var fields: [String: String] = [:]
    private var matched: [String: String]?
    private init(postID: String) { wanted = "t3_" + postID }

    static func read(_ data: Data, postID: String, url: URL) throws -> CapturedPost {
        let raw = String(decoding: data, as: UTF8.self).lowercased()
        guard !raw.contains("<!doctype"), !raw.contains("<!entity") else { throw CaptureError.invalidFeed }
        let reader = AtomPostReader(postID: postID)
        let parser = XMLParser(data: data)
        parser.shouldResolveExternalEntities = false
        parser.externalEntityResolvingPolicy = .never
        parser.delegate = reader
        let parsed = parser.parse()
        guard let entry = reader.matched, parsed || parser.parserError == nil || (parser.parserError as NSError?)?.code == XMLParser.ErrorCode.delegateAbortedParseError.rawValue,
              let title = entry["title"], !title.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty,
              let html = entry["content"] else { throw CaptureError.invalidFeed }
        let document = try SwiftSoup.parseBodyFragment(html, url.absoluteString)
        let markdown: String
        if let body = try document.select(".md").first() { markdown = try PostMarkdown.render(body, baseURL: url) }
        else {
            // Link/media posts have no .md body. Keep their media and target;
            // omit Reddit's generated submission metadata and [comments] link.
            var parts: [String] = []
            for image in try document.select("img[src]").array() { parts.append(try PostMarkdown.render(image, baseURL: url)) }
            if let link = try document.select("a[href]").array().first(where: { try $0.text() == "[link]" }),
               let target = URL(string: try link.attr("href"), relativeTo: url)?.absoluteURL,
               RedditURL.canonicalPost(target) != url { parts.append(try PostMarkdown.render(link, baseURL: url)) }
            markdown = parts.joined(separator: "\n\n")
        }
        let body = markdown.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !body.isEmpty else { throw CaptureError.unreadablePost }
        guard body.utf8.count <= 512 * 1024 else { throw CaptureError.responseTooLarge }
        return CapturedPost(id: postID, title: title.trimmingCharacters(in: .whitespacesAndNewlines),
                            author: (entry["name"] ?? "").replacingOccurrences(of: "/u/", with: ""), url: url, markdown: body)
    }

    func parser(_ parser: XMLParser, didStartElement elementName: String, namespaceURI: String?, qualifiedName qName: String?, attributes attributeDict: [String: String]) {
        path.append(elementName)
        if elementName == "entry" { inEntry = true; fields = [:] }
    }
    func parser(_ parser: XMLParser, foundCharacters string: String) {
        guard inEntry, let field = path.last, ["id", "title", "content", "name"].contains(field) else { return }
        fields[field, default: ""] += string
    }
    func parser(_ parser: XMLParser, didEndElement elementName: String, namespaceURI: String?, qualifiedName qName: String?) {
        if elementName == "entry" {
            if fields["id"]?.trimmingCharacters(in: .whitespacesAndNewlines) == wanted { matched = fields; parser.abortParsing() }
            inEntry = false
        }
        if !path.isEmpty { path.removeLast() }
    }
}
