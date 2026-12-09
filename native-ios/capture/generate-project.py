#!/usr/bin/env python3
"""Generate the Companion Capture app and its embedded share extension."""
import hashlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent
objects = []
def ident(value): return hashlib.sha256(value.encode()).hexdigest()[:24].upper()
def add(key, body): objects.append(f"{ident(key)} = {{ {body} }};")
def refs(keys): return "(" + ", ".join(ident(key) for key in keys) + ",)" if keys else "()"

files = {"App/CompanionCaptureApp.swift": "sourcecode.swift", "Extension/ShareViewController.swift": "sourcecode.swift",
         "PrivacyInfo.xcprivacy": "text.xml", "ThirdPartyNotices.txt": "text", "../Resources/Assets.xcassets": "folder.assetcatalog"}
for path, kind in files.items():
    add(path, f'isa = PBXFileReference; lastKnownFileType = {kind}; path = "{path}"; sourceTree = "<group>";')
for target, sources, resources in [
    ("app", ["App/CompanionCaptureApp.swift"], ["PrivacyInfo.xcprivacy", "ThirdPartyNotices.txt", "../Resources/Assets.xcassets"]),
    ("extension", ["Extension/ShareViewController.swift"], ["PrivacyInfo.xcprivacy", "ThirdPartyNotices.txt"]),
]:
    for path in sources + resources: add(f"build:{target}:{path}", f'isa = PBXBuildFile; fileRef = {ident(path)};')
    for phase, paths in [("Sources", sources), ("Resources", resources)]:
        add(f"{target}:{phase}", f'isa = PBX{phase}BuildPhase; buildActionMask = 2147483647; files = {refs([f"build:{target}:{p}" for p in paths])}; runOnlyForDeploymentPostprocessing = 0;')
add("package", 'isa = XCLocalSwiftPackageReference; relativePath = ".";')
add("core", f'isa = XCSwiftPackageProductDependency; package = {ident("package")}; productName = CaptureCore;')
add("core:link", f'isa = PBXBuildFile; productRef = {ident("core")};')
for target in ["app", "extension"]:
    add(f"{target}:Frameworks", f'isa = PBXFrameworksBuildPhase; buildActionMask = 2147483647; files = {refs(["core:link"] if target == "extension" else [])}; runOnlyForDeploymentPostprocessing = 0;')
add("app:product", 'isa = PBXFileReference; explicitFileType = wrapper.application; path = CompanionCapture.app; sourceTree = BUILT_PRODUCTS_DIR;')
add("extension:product", 'isa = PBXFileReference; explicitFileType = "wrapper.app-extension"; path = CompanionShare.appex; sourceTree = BUILT_PRODUCTS_DIR;')
add("embed:build", f'isa = PBXBuildFile; fileRef = {ident("extension:product")}; settings = {{ ATTRIBUTES = (RemoveHeadersOnCopy,); }};')
add("embed", f'isa = PBXCopyFilesBuildPhase; buildActionMask = 2147483647; dstPath = ""; dstSubfolderSpec = 13; files = {refs(["embed:build"])}; name = "Embed App Extensions"; runOnlyForDeploymentPostprocessing = 0;')
add("proxy", f'isa = PBXContainerItemProxy; containerPortal = {ident("project")}; proxyType = 1; remoteGlobalIDString = {ident("extension")}; remoteInfo = CompanionShare;')
add("dependency", f'isa = PBXTargetDependency; target = {ident("extension")}; targetProxy = {ident("proxy")};')
add("products", f'isa = PBXGroup; name = Products; children = {refs(["app:product", "extension:product"])}; sourceTree = "<group>";')
add("root", f'isa = PBXGroup; children = {refs(list(files) + ["products"])}; sourceTree = "<group>";')
for mode in ["Debug", "Release"]:
    add(f"project:{mode}", f'isa = XCBuildConfiguration; name = {mode}; buildSettings = {{ CLANG_ENABLE_MODULES = YES; SDKROOT = iphoneos; SWIFT_VERSION = 6.0; IPHONEOS_DEPLOYMENT_TARGET = 17.0; }};')
    for target, product, bundle, plist in [
        ("app", "CompanionCapture", "ai.cavi.companion.capture", "App/Info.plist"),
        ("extension", "CompanionShare", "ai.cavi.companion.capture.share", "Extension/Info.plist"),
    ]:
        extra = 'ASSETCATALOG_COMPILER_APPICON_NAME = AppIcon;' if target == "app" else 'APPLICATION_EXTENSION_API_ONLY = YES; SKIP_INSTALL = YES;'
        optimization = '"-Onone"' if mode == "Debug" else '"-O"'
        add(f"{target}:{mode}", f'isa = XCBuildConfiguration; name = {mode}; buildSettings = {{ PRODUCT_NAME = {product}; PRODUCT_BUNDLE_IDENTIFIER = {bundle}; INFOPLIST_FILE = {plist}; CODE_SIGN_STYLE = Automatic; CURRENT_PROJECT_VERSION = 1; MARKETING_VERSION = 0.1.0; TARGETED_DEVICE_FAMILY = "1,2"; SUPPORTED_PLATFORMS = "iphoneos iphonesimulator"; SWIFT_OPTIMIZATION_LEVEL = {optimization}; LD_RUNPATH_SEARCH_PATHS = "$(inherited) @executable_path/Frameworks @executable_path/../../Frameworks"; {extra} }};')
for scope in ["project", "app", "extension"]:
    add(f"config:{scope}", f'isa = XCConfigurationList; buildConfigurations = {refs([scope + ":Debug", scope + ":Release"])}; defaultConfigurationIsVisible = 0; defaultConfigurationName = Release;')
for target, name, product_type in [("app", "CompanionCapture", "application"), ("extension", "CompanionShare", "app-extension")]:
    phases = [f"{target}:Sources", f"{target}:Frameworks", f"{target}:Resources"] + (["embed"] if target == "app" else [])
    add(target, f'isa = PBXNativeTarget; name = {name}; buildConfigurationList = {ident("config:" + target)}; buildPhases = {refs(phases)}; buildRules = (); dependencies = {refs(["dependency"] if target == "app" else [])}; packageProductDependencies = {refs(["core"] if target == "extension" else [])}; productName = {name}; productReference = {ident(target + ":product")}; productType = "com.apple.product-type.{product_type}";')
add("project", f'isa = PBXProject; attributes = {{ BuildIndependentTargetsInParallel = YES; LastUpgradeCheck = 2700; }}; buildConfigurationList = {ident("config:project")}; compatibilityVersion = "Xcode 14.0"; developmentRegion = en; knownRegions = (en, Base); mainGroup = {ident("root")}; productRefGroup = {ident("products")}; projectDirPath = ""; projectRoot = ""; packageReferences = {refs(["package"])}; targets = {refs(["app", "extension"])};')
project = ROOT / "CompanionCapture.xcodeproj"
project.mkdir(exist_ok=True)
(project / "project.pbxproj").write_text("// !$*UTF8*$!\n{ archiveVersion = 1; classes = {}; objectVersion = 56; objects = {\n" + "\n".join(objects) + f"\n}}; rootObject = {ident('project')}; }}\n")
scheme = project / "xcshareddata/xcschemes"
scheme.mkdir(parents=True, exist_ok=True)
(scheme / "CompanionCapture.xcscheme").write_text(f'''<?xml version="1.0" encoding="UTF-8"?>
<Scheme LastUpgradeVersion="2700" version="1.3">
 <BuildAction parallelizeBuildables="YES" buildImplicitDependencies="YES"><BuildActionEntries><BuildActionEntry buildForRunning="YES" buildForTesting="YES" buildForProfiling="YES" buildForArchiving="YES" buildForAnalyzing="YES"><BuildableReference BuildableIdentifier="primary" BlueprintIdentifier="{ident('app')}" BuildableName="CompanionCapture.app" BlueprintName="CompanionCapture" ReferencedContainer="container:CompanionCapture.xcodeproj"/></BuildActionEntry></BuildActionEntries></BuildAction>
 <LaunchAction buildConfiguration="Debug" selectedDebuggerIdentifier="Xcode.DebuggerFoundation.Debugger.LLDB" selectedLauncherIdentifier="Xcode.IDEFoundation.Launcher.LLDB" launchStyle="0"><BuildableProductRunnable runnableDebuggingMode="0"><BuildableReference BuildableIdentifier="primary" BlueprintIdentifier="{ident('app')}" BuildableName="CompanionCapture.app" BlueprintName="CompanionCapture" ReferencedContainer="container:CompanionCapture.xcodeproj"/></BuildableProductRunnable></LaunchAction>
 <ProfileAction buildConfiguration="Release"/><AnalyzeAction buildConfiguration="Debug"/><ArchiveAction buildConfiguration="Release" revealArchiveInOrganizer="YES"/>
</Scheme>
''')
