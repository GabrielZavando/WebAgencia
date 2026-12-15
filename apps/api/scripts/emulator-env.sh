#!/usr/bin/env bash
# Emulator runtime resolver for `test:e2e:emulator`.
#
# The Firestore emulator (firebase-tools) requires Java >= 21, but the
# system Java may be older. When a portable JDK 21 is installed under
# ~/tools/jdk-21*, this script promotes it to PATH/JAVA_HOME before
# exec'ing the requested command. Otherwise the system Java is used
# unchanged, so CI hosts with a proper JDK are unaffected.
JDK_DIR="${HOME}/tools"
for candidate in "${JDK_DIR}"/jdk-21*; do
  if [ -x "${candidate}/bin/java" ]; then
    export JAVA_HOME="${candidate}"
    export PATH="${candidate}/bin:${PATH}"
    break
  fi
done
exec "$@"
