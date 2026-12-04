export default {
  extends: ["@commitlint/config-conventional"],
  rules: {
    "scope-enum": [
      2,
      "always",
      [
        "main",
        "preload",
        "renderer",
        "shared",
        "sentinel",
        "ui",
        "i18n",
        "build",
        "ci",
        "docs",
        "deps",
      ],
    ],
  },
};
