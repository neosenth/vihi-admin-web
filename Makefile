# Variables
APP_NAME=vihi-admin-web
DOCKER_IMAGE?=neosenth/vihi-admin-web

.PHONY: all install build run dev preview test clean docker-build help \
        tag tag-patch tag-minor tag-major

all: build

install: ## Install dependencies from package-lock.json
	npm ci

build: ## Build the production web bundle
	npm run build

run: dev ## Run the local dev server

dev: ## Run the local dev server
	npm run dev

preview: ## Preview the production build locally
	npm run preview

test: ## Run tests
	npm run test

clean: ## Remove build artifacts
	rm -rf dist *.tsbuildinfo

docker-build: ## Build the Docker image locally
	docker build -t $(DOCKER_IMAGE):local .

# ==================== Help ====================

help: ## Show this help message
	@echo "Usage: make [target]"
	@echo ""
	@echo "Build & Run:"
	@grep -E '^(install|build|run|dev|preview|test|clean|docker-build):.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-20s\033[0m %s\n", $$1, $$2}'
	@echo ""
	@echo "Version Control:"
	@grep -E '^tag[a-zA-Z_-]*:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-20s\033[0m %s\n", $$1, $$2}'
	@echo ""
	@echo "Examples:"
	@echo "  make build      # Build the production bundle"
	@echo "  make test       # Run Vitest"
	@echo "  make tag        # Create and push next patch tag"

# ==================== Version Control ====================

tag: tag-patch ## Tag and push a new version (defaults to patch)

tag-patch: ## Increment patch version (v1.0.0 -> v1.0.1)
	@LATEST=$$(git describe --tags --abbrev=0 2>/dev/null); \
	if [ -n "$$LATEST" ]; then \
		COMMITS=$$(git rev-list $$LATEST..HEAD --count 2>/dev/null || echo "0"); \
		if [ "$$COMMITS" -eq 0 ]; then \
			echo "No new commits since $$LATEST; skipping tag."; \
			exit 0; \
		fi; \
	fi; \
	LATEST=$${LATEST:-v0.0.0}; \
	MAJOR=$$(echo $$LATEST | sed 's/v//' | cut -d. -f1); \
	MINOR=$$(echo $$LATEST | sed 's/v//' | cut -d. -f2); \
	PATCH=$$(echo $$LATEST | sed 's/v//' | cut -d. -f3); \
	NEW_PATCH=$$((PATCH + 1)); \
	NEW_TAG="v$$MAJOR.$$MINOR.$$NEW_PATCH"; \
	echo "Bumping $$LATEST -> $$NEW_TAG"; \
	git tag -a $$NEW_TAG HEAD -m "Release $$NEW_TAG"; \
	git push origin $$NEW_TAG

tag-minor: ## Increment minor version (v1.0.3 -> v1.1.0)
	@LATEST=$$(git describe --tags --abbrev=0 2>/dev/null); \
	if [ -n "$$LATEST" ]; then \
		COMMITS=$$(git rev-list $$LATEST..HEAD --count 2>/dev/null || echo "0"); \
		if [ "$$COMMITS" -eq 0 ]; then \
			echo "No new commits since $$LATEST; skipping tag."; \
			exit 0; \
		fi; \
	fi; \
	LATEST=$${LATEST:-v0.0.0}; \
	MAJOR=$$(echo $$LATEST | sed 's/v//' | cut -d. -f1); \
	MINOR=$$(echo $$LATEST | sed 's/v//' | cut -d. -f2); \
	NEW_MINOR=$$((MINOR + 1)); \
	NEW_TAG="v$$MAJOR.$$NEW_MINOR.0"; \
	echo "Bumping $$LATEST -> $$NEW_TAG"; \
	git tag -a $$NEW_TAG HEAD -m "Release $$NEW_TAG"; \
	git push origin $$NEW_TAG

tag-major: ## Increment major version (v1.2.3 -> v2.0.0)
	@LATEST=$$(git describe --tags --abbrev=0 2>/dev/null); \
	if [ -n "$$LATEST" ]; then \
		COMMITS=$$(git rev-list $$LATEST..HEAD --count 2>/dev/null || echo "0"); \
		if [ "$$COMMITS" -eq 0 ]; then \
			echo "No new commits since $$LATEST; skipping tag."; \
			exit 0; \
		fi; \
	fi; \
	LATEST=$${LATEST:-v0.0.0}; \
	MAJOR=$$(echo $$LATEST | sed 's/v//' | cut -d. -f1); \
	NEW_MAJOR=$$((MAJOR + 1)); \
	NEW_TAG="v$$NEW_MAJOR.0.0"; \
	echo "Bumping $$LATEST -> $$NEW_TAG"; \
	git tag -a $$NEW_TAG HEAD -m "Release $$NEW_TAG"; \
	git push origin $$NEW_TAG
