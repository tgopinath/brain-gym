#!/bin/sh
# Runs tools/rules.test.mjs against the Firestore emulator (port 8181). Needs Java 21+:
# set JAVA_HOME, or the Android Studio JDK is used when present.
AS_JDK="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
if [ -z "$JAVA_HOME" ] && [ -d "$AS_JDK" ]; then export JAVA_HOME="$AS_JDK"; fi
[ -n "$JAVA_HOME" ] && export PATH="$JAVA_HOME/bin:$PATH"
exec npx --yes firebase-tools@15 emulators:exec --only firestore --project demo-brain-gym 'node tools/rules.test.mjs'
