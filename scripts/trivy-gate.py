import json
import sys

report_path = sys.argv[1]

try:
    with open(report_path, encoding="utf-8") as file:
        report = json.load(file)
except (OSError, json.JSONDecodeError) as error:
    print(f"Gate failed: cannot read Trivy report: {error}")
    sys.exit(1)

findings = []

for result in report.get("Results") or []:
    target = result.get("Target", "")
    vulnerabilities = result.get("Vulnerabilities") or []

    for vuln in vulnerabilities:
        findings.append({
            "severity": vuln.get("Severity", ""),
            "target": target,
            "pkg": vuln.get("PkgName", ""),
            "installed": vuln.get("InstalledVersion", ""),
            "fixed": vuln.get("FixedVersion", ""),
            "cve": vuln.get("VulnerabilityID", ""),
        })

if findings:
    print(f"Gate failed: {len(findings)} fixable HIGH/CRITICAL vulnerabilities found.")

    for item in findings:
        print(
            f"[{item['severity']}] {item['cve']} | {item['pkg']} "
            f"{item['installed']} -> {item['fixed']} ({item['target']})"
        )

    sys.exit(1)

print("Gate passed: 0 fixable HIGH/CRITICAL vulnerabilities.")
