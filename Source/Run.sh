#!/usr/bin/env sh

Build "Source/Configuration/**/*.{ts,json}" \
	--ESBuild Source/ESBuild.ts

Build "Source/**/*.ts" \
	--ESBuild Configuration/ESBuild/Config/TargetConfig.js \
	--Watch
