import { ast, defineRule, registerDiagnostic } from "@biomejs/runtime/plugin";

function* tokens(node) {
  for (const element of node.childrenWithTokens()) {
    if (element.leadingComments) {
      yield element;
    } else {
      yield* tokens(element);
    }
  }
}

export const noComments = defineRule({
  query: ast("JS_MODULE", "JS_SCRIPT"),
  run(root) {
    for (const token of tokens(root)) {
      for (const comment of [...token.leadingComments(), ...token.trailingComments()]) {
        if (!comment.text.startsWith("// biome-ignore")) {
          registerDiagnostic(comment, "error", "No comments: the code speaks for itself.");
        }
      }
    }
  },
});
