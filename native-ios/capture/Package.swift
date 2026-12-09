// swift-tools-version: 6.2
import PackageDescription

let package = Package(
    name: "CompanionCapture",
    platforms: [.macOS(.v14), .iOS(.v17)],
    products: [
        .library(name: "CaptureCore", targets: ["CaptureCore"]),
        .executable(name: "companion-capture", targets: ["CaptureCLI"]),
    ],
    dependencies: [.package(url: "https://github.com/scinfu/SwiftSoup.git", exact: "2.14.3")],
    targets: [
        .target(name: "CaptureCore", dependencies: ["SwiftSoup"]),
        .executableTarget(name: "CaptureCLI", dependencies: ["CaptureCore"]),
        .testTarget(name: "CaptureCoreTests", dependencies: ["CaptureCore"]),
    ]
)
