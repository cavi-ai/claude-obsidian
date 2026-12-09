import Foundation
import SwiftSoup

enum PostMarkdown {
    static func render(_ node: Node, baseURL: URL) throws -> String {
        if let text = node as? TextNode { return escape(text.getWholeText()) }
        guard let element = node as? Element else { return "" }
        let tag = element.tagName().lowercased()
        if ["script", "style", "iframe", "form", "button", "input"].contains(tag) { return "" }
        if tag == "pre" {
            let text = try element.text(trimAndNormaliseWhitespace: false)
            let fence = codeFence(text, minimum: 3)
            return "\n\n\(fence)\n\(text)\n\(fence)\n\n"
        }
        if tag == "table" {
            let rows = try element.select("tr").array().map { row in
                try row.children().array().filter { ["th", "td"].contains($0.tagName()) }.map { cell in
                    try cell.getChildNodes().map { try render($0, baseURL: baseURL) }.joined()
                        .trimmingCharacters(in: .whitespacesAndNewlines)
                        .replacingOccurrences(of: "|", with: "\\|").replacingOccurrences(of: "\n", with: "<br>")
                }
            }.filter { !$0.isEmpty }
            guard let header = rows.first else { return "" }
            let width = rows.map(\.count).max() ?? header.count
            func line(_ cells: [String]) -> String { "| " + (cells + Array(repeating: "", count: width - cells.count)).joined(separator: " | ") + " |" }
            return "\n\n" + ([line(header), line(Array(repeating: "---", count: width))] + rows.dropFirst().map(line)).joined(separator: "\n") + "\n\n"
        }
        let children = try element.getChildNodes().map { try render($0, baseURL: baseURL) }.joined()
        switch tag {
        case "br": return "\n"
        case "p", "div", "section", "article": return "\n\n" + children + "\n\n"
        case "h1", "h2", "h3", "h4", "h5", "h6": return "\n\n" + String(repeating: "#", count: Int(tag.dropFirst()) ?? 2) + " " + children.trimmingCharacters(in: .whitespacesAndNewlines) + "\n\n"
        case "strong", "b": return "**" + children + "**"
        case "em", "i": return "*" + children + "*"
        case "del", "s": return "~~" + children + "~~"
        case "code":
            let text = try element.text(trimAndNormaliseWhitespace: false)
            let fence = codeFence(text, minimum: 1)
            return fence + " " + text + " " + fence
        case "li":
            let marker = element.parent()?.tagName() == "ol" ? "1. " : "- "
            return "\n" + marker + children.trimmingCharacters(in: .whitespacesAndNewlines).replacingOccurrences(of: "\n", with: "\n   ") + "\n"
        case "ul", "ol": return "\n\n" + children + "\n\n"
        case "blockquote": return "\n\n" + children.trimmingCharacters(in: .whitespacesAndNewlines).split(separator: "\n", omittingEmptySubsequences: false).map { "> " + $0 }.joined(separator: "\n") + "\n\n"
        case "hr": return "\n\n---\n\n"
        case "a":
            guard let href = safeLink(try element.attr("href"), baseURL: baseURL) else { return children }
            return "[\(children)](<\(href)>)"
        case "img":
            guard let src = safeLink(try element.attr("src"), baseURL: baseURL) else { return "" }
            return "![\(escape(try element.attr("alt")))](<\(src)>)"
        default: return children
        }
    }

    private static func safeLink(_ value: String, baseURL: URL) -> String? {
        guard let url = URL(string: value, relativeTo: baseURL)?.absoluteURL,
              ["https", "http"].contains(url.scheme), url.user == nil, url.password == nil else { return nil }
        return url.absoluteString.replacingOccurrences(of: "<", with: "%3C").replacingOccurrences(of: ">", with: "%3E")
    }
    private static func escape(_ text: String) -> String {
        var result = text.replacingOccurrences(of: "\\", with: "\\\\")
        for character in ["*", "_", "`", "[", "]", "<", ">"] { result = result.replacingOccurrences(of: character, with: "\\" + character) }
        return result
    }
    private static func codeFence(_ text: String, minimum: Int) -> String {
        let longest = text.split(whereSeparator: { $0 != "`" }).map(\.count).max() ?? 0
        return String(repeating: "`", count: max(minimum, longest + 1))
    }
}
