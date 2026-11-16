PREFIX ?= /usr/local
DESTDIR ?=
VERSION ?= 0.1.0
ARCH ?= unknown
# Output of npm run build; package builds pass their own build of the sources.
WEB_DIST ?= web/dist

.PHONY: all install
all:

install:
	install -Dm0755 bin/onekvm-ocr $(DESTDIR)$(PREFIX)/bin/onekvm-ocr
	install -d $(DESTDIR)$(PREFIX)/web
	cp -R $(WEB_DIST)/. $(DESTDIR)$(PREFIX)/web/
	find $(DESTDIR)$(PREFIX)/web -type f -exec chmod 0644 {} +
	sed -e 's/@VERSION@/$(VERSION)/g' -e 's/@ARCH@/$(ARCH)/g' manifest.json.in >$(DESTDIR)$(PREFIX)/manifest.json
	chmod 0644 $(DESTDIR)$(PREFIX)/manifest.json
