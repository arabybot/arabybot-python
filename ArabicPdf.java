import java.io.*;
import java.nio.file.*;
import javax.xml.transform.*;
import javax.xml.transform.sax.SAXResult;
import javax.xml.transform.stream.StreamSource;
import org.apache.fop.apps.*;

public class ArabicPdf {
    public static void main(String[] args) throws Exception {
        // reads fop.xconf and finds the font files next to it
        FopFactory factory = FopFactory.newInstance(new File("fop.xconf"));
        try (OutputStream out = new BufferedOutputStream(Files.newOutputStream(Path.of("invoice-ar.pdf")))) {
            Fop fop = factory.newFop(MimeConstants.MIME_PDF, out);
            Transformer copy = TransformerFactory.newInstance().newTransformer();
            copy.transform(new StreamSource(new File("invoice-ar.fo")), new SAXResult(fop.getDefaultHandler()));
        }
    }
}
