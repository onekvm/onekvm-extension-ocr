SUMMARY = "Browser-local Chinese and English screen OCR extension for OneKVM"
LICENSE = "GPL-3.0-only & Apache-2.0 & MIT"
LIC_FILES_CHKSUM = "file://LICENSE;md5=1ebbd3e34237af26da5dc08a4e440464 \
                    file://licenses/Apache-2.0.txt;md5=3b83ef96387f14655fc854ddc3c6bd57"
PR = "r1"

ONEKVM_COMPONENT_GIT_URI ??= "git://github.com/onekvm/onekvm-extension-ocr.git;protocol=https;branch=main"
ONEKVM_COMPONENT_SRCREV ??= ""
# Until release registration supplies a commit, the debug worktree is the source.
# externalsrc still inspects SCM revisions unless its URI is omitted here.
SRC_URI = "${@'' if d.getVar('EXTERNALSRC') else d.getVar('ONEKVM_COMPONENT_GIT_URI')}"
SRCREV = "${ONEKVM_COMPONENT_SRCREV}"

inherit onekvm-extension onekvm-web

ONEKVM_EXTENSION_ID = "ocr"
ONEKVM_EXTENSION_API_VERSION = "2"
ONEKVM_EXTENSION_MANIFEST_TEMPLATE = "${S}/manifest.json.in"

ONEKVM_WEB_SCRIPT = "build"
do_compile() {
    onekvm_web_build
}
do_install() {
    oe_runmake -C ${S} install WEB_DIST=${ONEKVM_WEB_BUILD_DIR}/web/dist DESTDIR=${D} PREFIX=${ONEKVM_EXTENSION_ROOT} VERSION=${PV} ARCH=${TARGET_ARCH}
}

RDEPENDS:${PN} += "onekvm-extension-host (>= 0.1.0-r36) onekvm-core (>= 0.1.0-r115) onekvm-ui (>= 0.2.0-r73)"
