export function collectAxeContrastViolations(result, context) {
  const violations = (result?.violations || []).filter(violation => violation.id === "color-contrast");
  return violations.flatMap(violation => (violation.nodes || []).map(node => {
    const checks = [...(node.any || []), ...(node.all || []), ...(node.none || [])];
    const data = checks.map(check => check.data).find(value =>
      value && (value.fgColor || value.bgColor || value.contrastRatio !== undefined)
    ) || {};
    return {
      theme: context.theme,
      viewport: context.viewport,
      view: context.view,
      rule: violation.id,
      impact: violation.impact || "unknown",
      selector: (node.target || []).join(" "),
      foregroundColor: data.fgColor || "unavailable",
      backgroundColor: data.bgColor || "unavailable",
      contrastRatio: data.contrastRatio ?? "unavailable",
      requiredRatio: data.expectedContrastRatio || "4.5:1",
      failureSummary: node.failureSummary || ""
    };
  }));
}

export function formatContrastReport(records) {
  const lines = ["Axe color-contrast violations: " + records.length];
  records.forEach((record, index) => {
    lines.push(
      (index + 1) + ". [" + record.theme + " | " + record.viewport + " | " + record.view + "] " +
      record.selector +
      " | foreground=" + record.foregroundColor +
      " | background=" + record.backgroundColor +
      " | contrast=" + record.contrastRatio +
      " | required=" + record.requiredRatio +
      (record.failureSummary ? " | " + record.failureSummary.replace(/\s+/g, " ").trim() : "")
    );
  });
  return lines.join("\n");
}
