import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, legalH2, legalLink } from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "Seguridad de la información · Questella",
  description: "Nuestra política de seguridad de la información, lo que hacemos para proteger tus datos y nuestros objetivos.",
  robots: { index: false }, // BORRADOR: quitar al publicar la versión definitiva
};

// BORRADOR. Solo afirma lo que se cumple hoy; los compromisos están redactados como compromisos.
const POLICY = [
  "Gestionamos los riesgos de seguridad de la información según las amenazas actuales y la realidad de nuestra organización.",
  "Aplicamos medidas de seguridad adecuadas a lo que hacemos y a los datos que tratamos.",
  "Gestionamos los incidentes de forma ordenada y tomamos medidas preventivas para que ocurran menos.",
  "Nos aseguramos de que solo las personas autorizadas accedan a la información.",
  "Mantenemos actualizado el conocimiento de seguridad de quienes trabajan en Questella.",
  "Cambiamos nuestros sistemas cuando hace falta para proteger la integridad de los datos y la disponibilidad del servicio.",
  "Cumplimos la legislación aplicable y revisamos esta política de forma periódica.",
];

const OBJECTIVES = [
  "Garantizar la confidencialidad, la integridad y la disponibilidad de la información de nuestros clientes.",
  "Revisar con regularidad quién tiene acceso a qué.",
  "Supervisar y ajustar de forma continua la configuración de seguridad según las buenas prácticas.",
  "Gestionar y auditar de forma sistemática el acceso a los servicios en la nube que usamos.",
  "Mantener la formación y la atención de nuestro equipo sobre seguridad.",
  "Medir y mejorar: aprender de cada incidente y de cada revisión.",
];

const CONTROLS = [
  ["Conexión cifrada.", "Todo el tráfico entre tu navegador y Questella viaja por HTTPS."],
  ["Contraseñas protegidas.", "Se guardan con un hash irreversible: nadie en Questella puede leerlas. También puedes entrar con tu cuenta de Google, sin que conozcamos tu contraseña de Google."],
  ["Sesiones seguras.", "La sesión vive en una cookie firmada, inaccesible desde JavaScript y que solo viaja por HTTPS. Dura hasta 30 días o hasta que cierras sesión."],
  ["Aislamiento por cuenta.", "Cada encuesta, respuesta y contacto pertenece a una cuenta, y solo esa cuenta puede verlos y modificarlos."],
  ["Borrado real.", "Puedes eliminar tu cuenta cuando quieras. Se borran tus encuestas, respuestas, contactos y automatizaciones."],
  ["Respuestas sin dirección IP.", "No guardamos la dirección IP de quien responde dentro de la respuesta."],
  ["Integraciones acotadas.", "Las automatizaciones solo llaman a direcciones HTTPS con nombre de dominio; rechazamos direcciones IP directas y nombres locales."],
  ["Medición solo con tu consentimiento.", "No cargamos herramientas de medición hasta que aceptas, y nunca en las encuestas públicas."],
  ["Sin entrenamiento con tus datos.", "No usamos tus respuestas para entrenar modelos de inteligencia artificial."],
];

export default function SecurityPage() {
  return (
    <LegalPage title="Seguridad de la información" updated="[COMPLETAR: fecha]">
      <p>
        Questella existe para que cualquier equipo pueda preguntar, conectar y descubrir. Eso solo funciona si las personas
        que usan la plataforma, y quienes responden sus encuestas, pueden confiar en que su información está protegida. Esta
        es nuestra política de seguridad de la información: lo que nos comprometemos a hacer y lo que hacemos hoy.
      </p>

      <h2 className={legalH2}>Nuestra política</h2>
      <p>En Questella nos comprometemos a:</p>
      <ul className="list-disc space-y-1 pl-5">
        {POLICY.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>

      <h2 className={legalH2}>Nuestros objetivos</h2>
      <ul className="list-disc space-y-1 pl-5">
        {OBJECTIVES.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>

      <h2 className={legalH2}>Lo que hacemos hoy</h2>
      <ul className="list-disc space-y-2 pl-5">
        {CONTROLS.map(([title, text]) => (
          <li key={title}>
            <strong>{title}</strong> {text}
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted-foreground">
        Más detalle sobre cookies en la <Link href="/cookies" className={legalLink}>política de cookies</Link> y sobre datos
        personales en la <Link href="/privacidad" className={legalLink}>política de privacidad</Link>.
      </p>

      <h2 className={legalH2}>Responsabilidad sobre los datos</h2>
      <p>
        Transferir datos a un proveedor no transfiere nuestra responsabilidad: seguimos respondiendo por ellos, actuemos como
        responsables o como encargados del tratamiento. Solo entregamos datos a autoridades públicas cuando una norma aplicable
        lo exige.
      </p>

      <h2 className={legalH2}>Compromiso de la dirección</h2>
      <p>
        Todas las personas que trabajan en Questella conocen esta política y deben actuar de acuerdo con ella. La dirección es
        responsable de los objetivos y aporta los recursos para cumplirlos.
      </p>
      <p className="text-sm text-muted-foreground">La dirección de QUESTELLA SRL</p>

      <h2 className={legalH2}>Contacto</h2>
      <p>
        Si encuentras una vulnerabilidad, sospechas un incidente o tu organización necesita un cuestionario de seguridad o un
        acuerdo de tratamiento de datos (DPA), escríbenos a <strong>info@questella.net</strong>. Respondemos a quien informe
        de buena fe y sin acceder a datos de terceros. Si un incidente afecta a tus datos personales, te lo comunicaremos
        [COMPLETAR: plazo, por ejemplo sin demora indebida y en un máximo de 72 horas desde que lo confirmemos].
      </p>
    </LegalPage>
  );
}
