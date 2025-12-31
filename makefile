.PHONY: docker-push docker-build build deps

deploy:
	nomad job run -var="now=$(date +%s)" nomad/pwa.nomad

docker-push: docker-build
	docker push inveracity/pwa-test:latest

docker-build: build
	docker build -t inveracity/pwa-test:latest -f docker/app.dockerfile .

build: deps
	bun run build

deps:
	bun install