import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, LegalTable, legalH2, legalLink } from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "Política de privacidad · Questella",
  description: "Qué datos trata Questella, para qué, con quién los comparte y cuánto tiempo los conserva.",
  robots: { index: false }, // BORRADOR: quitar al publicar la versión definitiva
};

// BORRADOR. Los textos [COMPLETAR] necesitan datos del titular y revisión legal antes de publicar.
const PROVIDERS = [
  ["Cloudflare", "Hosting de la aplicación, red de entrega, protección y registros de acceso.", "Red global"],
  ["Neon (sobre AWS)", "Base de datos con cuentas, encuestas, respuestas y contactos.", "EE. UU. (Ohio, us-east-2)"],
  ["Resend", "Envío de correos de las automatizaciones y avisos.", "EE. UU."],
  ["Anthropic", "Modelo de IA para crear encuestas y para las automatizaciones con IA.", "EE. UU."],
  ["Google (Tag Manager)", "Medición del uso, solo si aceptas las cookies de medición.", "EE. UU. / UE"],
];

const RETENTION = [
  ["Cuenta, encuestas, respuestas y contactos", "Hasta que borres la cuenta o el elemento. Al borrar la cuenta se eliminan todos juntos."],
  ["Sesión de inicio de sesión", "Hasta 30 días o hasta que cierres sesión."],
  ["Registros técnicos de Cloudflare", "[COMPLETAR: plazo según el plan contratado]"],
  ["Correos enviados por automatizaciones", "Según el registro de entrega de Resend. [COMPLETAR: plazo]"],
  ["Datos de facturación", "[COMPLETAR: cuando existan cobros y según la ley aplicable]"],
  ["Copias de seguridad", "[COMPLETAR: plazo de las copias de Neon]"],
];

export default function PrivacyPage() {
  return (
    <LegalPage title="Política de privacidad" updated="[COMPLETAR: fecha]">
      <p>
        Esta política explica cómo trata Questella los datos personales en questella.net y app.questella.net. Hay dos
        situaciones distintas y conviene separarlas: los datos de las personas que tienen cuenta en Questella, y los datos de
        las personas que responden las encuestas que crean nuestros clientes.
      </p>

      <h2 className={legalH2}>1. Quién es responsable</h2>
      <p>
        <strong>QUESTELLA SRL</strong> [COMPLETAR: domicilio y país]. Contacto para todo, incluida la privacidad:{" "}
        <strong>info@questella.net</strong>.
      </p>
      <ul className="list-disc space-y-1 pl-5">
        <li>
          Para los datos de tu cuenta, Questella es el <strong>responsable</strong> del tratamiento.
        </li>
        <li>
          Para las respuestas y los contactos que cargas en tus encuestas, tú eres el responsable y Questella actúa como{" "}
          <strong>encargado</strong>: los trata solo para prestarte el servicio y siguiendo tus instrucciones. Si necesitas un
          acuerdo de tratamiento de datos (DPA), escríbenos.
        </li>
      </ul>

      <h2 className={legalH2}>2. Qué datos tratamos</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>
          <strong>Cuenta:</strong> correo, nombre, contraseña (la guardamos cifrada con hash, nunca en texto legible), plan y
          preferencias de avisos. Si entras con Google, recibimos tu correo y tu nombre desde Google.
        </li>
        <li>
          <strong>Contenido que creas:</strong> encuestas, preguntas, enlaces de recolección, comentarios, automatizaciones y
          los contactos que importas (correo, nombre, idioma y campos personalizados).
        </li>
        <li>
          <strong>Respuestas a encuestas:</strong> las respuestas, la fecha de inicio y de fin, el enlace por el que llegó la
          persona y las variables que el enlace incluya. No guardamos la dirección IP en la respuesta.
        </li>
        <li>
          <strong>Uso de la IA:</strong> el texto que escribes para generar una encuesta y el consumo de créditos.
        </li>
        <li>
          <strong>Datos técnicos:</strong> Cloudflare registra direcciones IP y datos del navegador para seguridad y
          funcionamiento.
        </li>
        <li>
          <strong>Cookies y medición:</strong> ver la <Link href="/cookies" className={legalLink}>política de cookies</Link>.
          Las encuestas públicas (questella.net/s/…) no cargan herramientas de medición.
        </li>
      </ul>

      <h2 className={legalH2}>3. Para qué los usamos y con qué base</h2>
      <LegalTable
        head={["Finalidad", "Base legal"]}
        rows={[
          ["Crear y mantener tu cuenta, prestar el servicio", "Ejecución del contrato"],
          ["Enviar avisos de respuestas y mensajes del servicio", "Ejecución del contrato / interés legítimo"],
          ["Seguridad, prevención de abusos y diagnóstico", "Interés legítimo"],
          ["Medición del uso para mejorar el producto", "Consentimiento (cookies de medición)"],
          ["Cumplir obligaciones legales y contables", "Obligación legal"],
        ]}
      />
      <p>
        No vendemos datos personales, no usamos cookies de publicidad y no tomamos decisiones automatizadas con efectos
        legales sobre las personas.
      </p>

      <h2 className={legalH2}>4. Inteligencia artificial</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>
          Cuando generas una encuesta con IA, enviamos a Anthropic el texto que escribes. No incluyas datos personales en esa
          descripción.
        </li>
        <li>
          Si activas una automatización con objetivo de IA (por ejemplo, resumir una respuesta), se envía a Anthropic el
          contenido de esa respuesta para generar el resultado.
        </li>
        <li>
          Según los términos comerciales de la API de Anthropic, los datos enviados por API no se usan para entrenar sus
          modelos. Questella tampoco entrena modelos con tus datos. [COMPLETAR: confirmar vigencia al publicar]
        </li>
      </ul>

      <h2 className={legalH2}>5. Con quién compartimos datos</h2>
      <p>Usamos estos proveedores, que tratan datos por nuestra cuenta:</p>
      <LegalTable head={["Proveedor", "Para qué", "Ubicación"]} rows={PROVIDERS} />
      <p>
        También compartimos datos con autoridades cuando una ley lo exige. Cuando un proveedor está en un país distinto del
        tuyo, la transferencia se apoya en [COMPLETAR: mecanismo, por ejemplo cláusulas contractuales tipo o marco de
        privacidad de datos, según corresponda].
      </p>

      <h2 className={legalH2}>6. Cuánto tiempo los conservamos</h2>
      <LegalTable head={["Dato", "Plazo"]} rows={RETENTION} />

      <h2 className={legalH2}>7. Tus derechos</h2>
      <p>
        Puedes pedir acceso, rectificación, supresión, limitación, portabilidad y oposición, y retirar un consentimiento cuando
        quieras sin afectar lo anterior. Puedes borrar tu cuenta desde la plataforma: se eliminan tus encuestas, respuestas y
        contactos. Para cualquier otro pedido escríbenos a <strong>info@questella.net</strong>; respondemos en un plazo de{" "}
        <strong>[COMPLETAR: plazo, por ejemplo 30 días]</strong> y antes verificamos tu identidad. Si no quedas conforme,
        puedes reclamar ante la autoridad de protección de datos de tu país.
      </p>
      <p>
        Si eres una persona que respondió una encuesta, el responsable de tus datos es quien te la envió; dirige tu pedido a esa
        organización.
      </p>

      <h2 className={legalH2}>8. Seguridad</h2>
      <p>
        Las medidas que aplicamos están descritas en la página de <Link href="/seguridad" className={legalLink}>seguridad</Link>.
      </p>

      <h2 className={legalH2}>9. Menores</h2>
      <p>Questella está pensada para personas adultas y no recopila a sabiendas datos de menores de 16 años.</p>

      <h2 className={legalH2}>10. Cambios</h2>
      <p>
        Publicaremos los cambios en esta página con la fecha actualizada y, si afectan de forma importante a tu cuenta, te
        avisaremos por correo.
      </p>
    </LegalPage>
  );
}
