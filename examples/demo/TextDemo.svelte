<script lang="ts">
  import { Keyflow, Document, LineText, Indent, Heading, key_presets } from '../../src/lib/index.js';
  import '../../src/lib/styles.css';
</script>

<Keyflow options={{ keys: key_presets.letters }}>
  <Document>
    <LineText><Heading level={1}>outlined text</Heading></LineText>
    <Indent>
      <LineText><Heading level={2}>a section</Heading></LineText>
      <Indent>
        <LineText>body text sits one indent deeper than its heading.</LineText>
        <LineText><Heading level={3}>a subsection</Heading></LineText>
      </Indent>
    </Indent>
  </Document>
</Keyflow>
