import { Document, Page, Text, View, StyleSheet } from "@react-pdf/renderer";

const styles = StyleSheet.create({
  page: { padding: 42, fontSize: 10, fontFamily: "Helvetica", color: "#1f2937" },
  header: { marginBottom: 18, borderBottomWidth: 1, borderBottomColor: "#d1d5db", paddingBottom: 10 },
  title: { fontSize: 18, fontWeight: "bold", marginBottom: 4 },
  section: { marginTop: 12 },
  sectionTitle: { fontSize: 12, fontWeight: "bold", marginBottom: 5 },
  paragraph: { marginBottom: 4, lineHeight: 1.35 },
  row: { flexDirection: "row", marginBottom: 3 },
  label: { width: 100, fontWeight: "bold" },
  footer: { position: "absolute", bottom: 28, left: 42, right: 42, borderTopWidth: 1, borderTopColor: "#d1d5db", paddingTop: 8, flexDirection: "row", justifyContent: "space-between" },
});

export function AssessmentReportPdf({ data, generatedAt }) {
  const patient = data?.patient ?? {};
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <Text style={styles.title}>{data?.clinic?.name ?? "Cabinet"}</Text>
          <Text>{data?.clinic?.address ?? ""}</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Informations du patient</Text>
          <View style={styles.row}><Text style={styles.label}>Patient</Text><Text>{`${patient.firstName ?? ""} ${patient.lastName ?? ""}`}</Text></View>
          <View style={styles.row}><Text style={styles.label}>Date de naissance</Text><Text>{patient.birthDate ? new Date(patient.birthDate).toLocaleDateString("fr-FR") : "—"}</Text></View>
          <View style={styles.row}><Text style={styles.label}>Âge</Text><Text>{data?.age ?? "—"}</Text></View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Motif</Text>
          <Text style={styles.paragraph}>{data?.motif || "—"}</Text>
        </View>

        {(data?.sections ?? []).map((section) => (
          <View key={section.id} style={styles.section}>
            <Text style={styles.sectionTitle}>{section.title}</Text>
            <Text style={styles.paragraph}>{section.content || "—"}</Text>
          </View>
        ))}

        {(data?.tests ?? []).length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Tests</Text>
            {data.tests.map((test) => (
              <Text key={test.id} style={styles.paragraph}>
                {test.name}: {test.score ? `${test.score}${test.scoreUnit ? ` ${test.scoreUnit}` : ""}` : "—"}
                {test.interpretation ? ` — ${test.interpretation}` : ""}
              </Text>
            ))}
          </View>
        )}

        {(data?.findings ?? []).length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Observations</Text>
            {data.findings.map((finding) => (
              <Text key={finding.id} style={styles.paragraph}>
                {finding.difficulty?.label || finding.skill?.label || finding.freeText}
                {finding.freeText ? ` — ${finding.freeText}` : ""}
              </Text>
            ))}
          </View>
        )}

        {(data?.diagnoses ?? []).length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Diagnostic</Text>
            {data.diagnoses.map((diagnosis) => (
              <Text key={diagnosis.id} style={styles.paragraph}>
                {diagnosis.diagnosisCode ? `${diagnosis.diagnosisCode} — ` : ""}{diagnosis.diagnosisLabel}
              </Text>
            ))}
          </View>
        )}

        <View style={styles.footer}>
          <Text>{data?.specialistName ?? ""}</Text>
          <Text>{new Date(data?.generatedAt ?? generatedAt).toLocaleDateString("fr-FR")}</Text>
        </View>
      </Page>
    </Document>
  );
}
