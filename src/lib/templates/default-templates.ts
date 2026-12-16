import {
  DEFAULT_OPTIONAL_SECTIONS,
  type OptionalSections,
  type TipTapDocument,
  type TipTapNode,
} from "@/types/database";

export interface DefaultTemplateSeed {
  name: string;
  description: string;
  category: string;
  country: string;
  language: string;
  optional_sections: OptionalSections;
  content_json: TipTapDocument;
}

function h1(text: string): TipTapNode {
  return {
    type: "heading",
    attrs: { level: 1, textAlign: "center" },
    content: [{ type: "text", text }],
  };
}

function h2(text: string): TipTapNode {
  return {
    type: "heading",
    attrs: { level: 2 },
    content: [{ type: "text", text }],
  };
}

function p(text: string): TipTapNode {
  return {
    type: "paragraph",
    content: [{ type: "text", text }],
  };
}

export const DEFAULT_TEMPLATES: DefaultTemplateSeed[] = [
  {
    name: "Contrato de Prestación de Servicios",
    description:
      "Acuerdo estándar para servicios profesionales, consultoría, desarrollo o diseño.",
    category: "servicios",
    country: "MX",
    language: "es",
    optional_sections: { ...DEFAULT_OPTIONAL_SECTIONS },
    content_json: {
      type: "doc",
      content: [
        h1("CONTRATO DE PRESTACIÓN DE SERVICIOS PROFESIONALES"),
        p(
          "En {{ciudad_jurisdiccion}}, a {{fecha_actual}}, celebran el presente Contrato de Prestación de Servicios:"
        ),
        h2("PARTES"),
        p(
          "Por una parte, {{empresa_nombre}}, representada por {{empresa_representante}}, con identificación fiscal {{empresa_rfc_nif}} y domicilio en {{empresa_direccion}} (en adelante, 'EL PRESTADOR')."
        ),
        p(
          "Por otra parte, {{cliente_nombre}}, en representación de {{cliente_empresa}}, con correo {{cliente_email}} y domicilio en {{cliente_direccion}} (en adelante, 'EL CLIENTE')."
        ),
        h2("OBJETO DEL CONTRATO"),
        p(
          "EL PRESTADOR se obliga a prestar a EL CLIENTE los servicios profesionales descritos en el alcance acordado, con la diligencia, calidad y estándares técnicos propios de su especialidad."
        ),
        h2("MONTO Y FORMA DE PAGO"),
        p(
          "Como contraprestación, EL CLIENTE pagará la cantidad total de {{monto_total}} {{moneda}}, mediante {{forma_pago}}, a la cuenta: {{empresa_cuenta_pago}}."
        ),
        h2("PLAZOS Y ENTREGABLES"),
        p(
          "El plazo estimado de ejecución y entrega será de {{plazo_entrega}}, sujeto a la entrega oportuna de insumos y aprobaciones por parte de EL CLIENTE."
        ),
        h2("CONFIDENCIALIDAD"),
        p(
          "Ambas partes se obligan a mantener estricta confidencialidad respecto de toda información técnica, comercial o estratégica compartida durante la vigencia de este contrato."
        ),
        h2("PROPIEDAD INTELECTUAL"),
        p(
          "Una vez liquidado el 100% de los honorarios acordados, los derechos patrimoniales sobre los entregables finales desarrollados específicamente para EL CLIENTE serán cedidos a este."
        ),
        h2("TERMINACIÓN"),
        p(
          "Cualquiera de las partes podrá dar por terminado el presente contrato mediante aviso por escrito con 15 días de anticipación, debiendo liquidarse los servicios efectivamente prestados hasta la fecha."
        ),
        h2("JURISDICCIÓN Y LEY APLICABLE"),
        p(
          "El presente contrato se regirá e interpretará de conformidad con las leyes aplicables de los Estados Unidos Mexicanos, sometiéndose a los tribunales competentes de {{ciudad_jurisdiccion}}."
        ),
      ],
    },
  },
  {
    name: "Servicios de Edición de Video",
    description:
      "Contrato especializado para producción, montaje, corrección de color y entrega audiovisual.",
    category: "audiovisual",
    country: "MX",
    language: "es",
    optional_sections: { ...DEFAULT_OPTIONAL_SECTIONS },
    content_json: {
      type: "doc",
      content: [
        h1("CONTRATO DE SERVICIOS DE EDICIÓN Y POSTPRODUCCIÓN DE VIDEO"),
        p("Celebrado el {{fecha_actual}} en {{ciudad_jurisdiccion}}."),
        h2("PARTES"),
        p(
          "EL EDITOR: {{empresa_nombre}}, representado por {{empresa_representante}} ({{empresa_email}})."
        ),
        p(
          "EL CLIENTE: {{cliente_nombre}} / {{cliente_empresa}} ({{cliente_email}})."
        ),
        h2("ALCANCE DE EDICIÓN Y ENTREGABLES"),
        p(
          "EL EDITOR realizará la edición, montaje, diseño sonoro básico, grafismos y corrección de color del material proporcionado por EL CLIENTE. El plazo de entrega es de {{plazo_entrega}}. Incluye hasta 2 rondas de revisiones; cambios adicionales se cotizarán por separado."
        ),
        h2("INSUMOS Y LICENCIAS"),
        p(
          "EL CLIENTE garantiza contar con los derechos sobre el material bruto entregado. La música o recursos de stock licenciados por EL EDITOR se regirán por sus respectivas licencias comerciales."
        ),
        h2("HONORARIOS Y PAGO"),
        p(
          "El importe total es de {{monto_total}} {{moneda}}, pagadero bajo la modalidad {{forma_pago}} a {{empresa_cuenta_pago}}."
        ),
        h2("PROPIEDAD INTELECTUAL Y PORTAFOLIO"),
        p(
          "Al completarse el pago total, EL CLIENTE adquiere el derecho de uso y explotación del video final. EL EDITOR conserva el derecho de mostrar fragmentos en su portafolio, salvo acuerdo de confidencialidad expreso."
        ),
        h2("JURISDICCIÓN Y LEY APLICABLE"),
        p(
          "Para la interpretación y cumplimiento de este contrato, las partes se someten a las leyes y tribunales de {{ciudad_jurisdiccion}}."
        ),
      ],
    },
  },
  {
    name: "Alianza o Colaboración Estratégica",
    description:
      "Acuerdo de colaboración comercial o técnica entre dos empresas o profesionales.",
    category: "alianza",
    country: "MX",
    language: "es",
    optional_sections: { ...DEFAULT_OPTIONAL_SECTIONS, payment: false },
    content_json: {
      type: "doc",
      content: [
        h1("ACUERDO DE ALIANZA Y COLABORACIÓN ESTRATÉGICA"),
        p("Suscrito el {{fecha_actual}} en {{ciudad_jurisdiccion}}."),
        h2("PARTES"),
        p(
          "Por una parte, {{empresa_nombre}}, representada por {{empresa_representante}}, y por otra parte, {{cliente_empresa}}, representada por {{cliente_nombre}}."
        ),
        h2("OBJETO DE LA ALIANZA"),
        p(
          "Las partes acuerdan colaborar de buena fe para el desarrollo conjunto de proyectos comerciales, intercambio de capacidades técnicas y referencia mutua de oportunidades, manteniendo cada una su total independencia jurídica, fiscal y laboral."
        ),
        h2("COMPROMISOS Y REPARTO DE INGRESOS"),
        p(
          "Para cada proyecto conjunto se definirá por escrito el alcance, responsable principal y esquema económico ({{monto_total}} {{moneda}} / {{forma_pago}} según anexo)."
        ),
        h2("CONFIDENCIALIDAD Y NO COMPETENCIA DESLEAL"),
        p(
          "Las partes protegerán la información confidencial compartida y se abstendrán de contactar directamente para eludir a la otra parte respecto de clientes presentados durante la alianza."
        ),
        h2("VIGENCIA Y TERMINACIÓN"),
        p(
          "El presente acuerdo tendrá vigencia indefinida o por {{plazo_entrega}}, pudiendo rescindirse mediante notificación escrita con 30 días de antelación."
        ),
        h2("JURISDICCIÓN Y LEY APLICABLE"),
        p(
          "Este acuerdo se rige por las leyes aplicables en {{ciudad_jurisdiccion}}."
        ),
      ],
    },
  },
  {
    name: "Acuerdo de Confidencialidad (NDA)",
    description:
      "Acuerdo mutuo o unilateral de no divulgación de información confidencial.",
    category: "nda",
    country: "MX",
    language: "es",
    optional_sections: {
      ...DEFAULT_OPTIONAL_SECTIONS,
      payment: false,
      deliverables: false,
    },
    content_json: {
      type: "doc",
      content: [
        h1("ACUERDO DE CONFIDENCIALIDAD Y NO DIVULGACIÓN (NDA)"),
        p("En {{ciudad_jurisdiccion}}, a {{fecha_actual}}."),
        h2("PARTES"),
        p(
          "Entre {{empresa_nombre}} (representada por {{empresa_representante}}) y {{cliente_nombre}} / {{cliente_empresa}} ({{cliente_email}})."
        ),
        h2("DEFINICIÓN DE INFORMACIÓN CONFIDENCIAL"),
        p(
          "Se considerará Información Confidencial toda información técnica, financiera, comercial, código fuente, estrategias, listas de clientes, precios y documentos revelados de forma oral, escrita o digital."
        ),
        h2("OBLIGACIONES DE CONFIDENCIALIDAD"),
        p(
          "La parte receptora se compromete a: (a) no divulgar la Información Confidencial a terceros sin autorización previa por escrito; (b) utilizarla exclusivamente para evaluar o ejecutar la relación comercial entre las partes; y (c) aplicar al menos el mismo grado de cuidado que utiliza para proteger su propia información."
        ),
        h2("EXCEPCIONES Y VIGENCIA"),
        p(
          "No será confidencial la información que sea de dominio público sin incumplimiento del presente acuerdo. Las obligaciones subsistirán por un periodo de 3 años posteriores a la terminación de la relación."
        ),
        h2("JURISDICCIÓN Y LEY APLICABLE"),
        p(
          "Las partes se someten a las leyes y tribunales competentes de {{ciudad_jurisdiccion}}."
        ),
      ],
    },
  },
  {
    name: "Acuerdo de Retainer Mensual",
    description:
      "Contrato de iguala o suscripción mensual continua de servicios con renovación periódica.",
    category: "retainer",
    country: "MX",
    language: "es",
    optional_sections: { ...DEFAULT_OPTIONAL_SECTIONS },
    content_json: {
      type: "doc",
      content: [
        h1("CONTRATO DE SERVICIOS CONTINUOS (RETAINER MENSUAL)"),
        p("Celebrado el {{fecha_actual}} en {{ciudad_jurisdiccion}}."),
        h2("PARTES"),
        p(
          "EL PRESTADOR: {{empresa_nombre}}, representado por {{empresa_representante}}."
        ),
        p(
          "EL CLIENTE: {{cliente_nombre}} ({{cliente_empresa}}), correo {{cliente_email}}."
        ),
        h2("OBJETO Y DISPONIBILIDAD MENSUAL"),
        p(
          "EL PRESTADOR asignará capacidad mensual dedicada para atender requerimientos continuos de EL CLIENTE dentro del alcance acordado. Las horas o entregables no utilizados en un mes no son acumulables salvo pacto por escrito."
        ),
        h2("CUOTA MENSUAL Y FACTURACIÓN"),
        p(
          "EL CLIENTE pagará una iguala mensual fija de {{monto_total}} {{moneda}}, pagadera por adelantado dentro de los primeros 5 días de cada mes mediante {{forma_pago}} a {{empresa_cuenta_pago}}."
        ),
        h2("RENOVACIÓN Y CANCELACIÓN"),
        p(
          "El contrato se renovará automáticamente de forma mensual. Cualquiera de las partes podrá cancelarlo avisando por escrito con al menos 15 días de anticipación al siguiente periodo de facturación."
        ),
        h2("CONFIDENCIALIDAD Y PROPIEDAD INTELECTUAL"),
        p(
          "Todo el material generado y liquidado pertenecerá a EL CLIENTE, manteniendo ambas partes estricta confidencialidad sobre la operación."
        ),
        h2("JURISDICCIÓN Y LEY APLICABLE"),
        p(
          "Regido por las leyes vigentes en {{ciudad_jurisdiccion}}."
        ),
      ],
    },
  },
  {
    name: "Contrato Freelance Genérico",
    description:
      "Contrato ágil para contrataciones independientes por proyecto o entregable.",
    category: "freelance",
    country: "MX",
    language: "es",
    optional_sections: { ...DEFAULT_OPTIONAL_SECTIONS },
    content_json: {
      type: "doc",
      content: [
        h1("CONTRATO DE SERVICIOS INDEPENDIENTES (FREELANCE)"),
        p("Fecha: {{fecha_actual}} · Lugar: {{ciudad_jurisdiccion}}."),
        h2("PARTES"),
        p(
          "CONTRATANTE: {{empresa_nombre}} ({{empresa_representante}})."
        ),
        p(
          "PROFESIONAL INDEPENDIENTE: {{cliente_nombre}} ({{cliente_empresa}}), RFC/NIF {{cliente_rfc_nif}}."
        ),
        h2("NATURALEZA INDEPENDIENTE"),
        p(
          "Las partes reconocen expresamente que no existe relación laboral ni subordinación alguna. El profesional independiente organiza su propio tiempo y herramientas para cumplir con los entregables."
        ),
        h2("ENTREGABLES Y PLAZO"),
        p(
          "El proyecto deberá completarse en un plazo de {{plazo_entrega}}, cumpliendo los criterios de aceptación definidos."
        ),
        h2("HONORARIOS"),
        p(
          "El pago total será de {{monto_total}} {{moneda}}, cubierto mediante {{forma_pago}} contra entrega y aprobación."
        ),
        h2("PROPIEDAD INTELECTUAL Y CONFIDENCIALIDAD"),
        p(
          "Todos los derechos sobre la obra creada por encargo se transfieren al CONTRATANTE al momento del pago total."
        ),
        h2("JURISDICCIÓN Y LEY APLICABLE"),
        p(
          "Sometido a las leyes y tribunales de {{ciudad_jurisdiccion}}."
        ),
      ],
    },
  },
  {
    name: "Cesión de Derechos de Imagen y Propiedad Intelectual",
    description:
      "Autorización y cesión de uso de imagen, voz y derechos patrimoniales de obra.",
    category: "derechos",
    country: "MX",
    language: "es",
    optional_sections: { ...DEFAULT_OPTIONAL_SECTIONS },
    content_json: {
      type: "doc",
      content: [
        h1("CONTRATO DE CESIÓN DE DERECHOS DE IMAGEN Y PROPIEDAD INTELECTUAL"),
        p("En {{ciudad_jurisdiccion}}, a {{fecha_actual}}."),
        h2("PARTES"),
        p(
          "CEDENTE: {{cliente_nombre}}, con identificación fiscal {{cliente_rfc_nif}} y domicilio en {{cliente_direccion}}."
        ),
        p(
          "CESIONARIO: {{empresa_nombre}}, representada por {{empresa_representante}}, con domicilio en {{empresa_direccion}}."
        ),
        h2("OBJETO DE LA CESIÓN"),
        p(
          "EL CEDENTE autoriza de manera expresa y cede a favor de EL CESIONARIO los derechos patrimoniales de uso, reproducción, distribución, comunicación pública y transformación de su imagen, voz y/o las obras creadas en el marco del proyecto."
        ),
        h2("ÁMBITO TERRITORIAL Y TEMPORAL"),
        p(
          "La presente cesión se otorga con alcance mundial y por el plazo máximo permitido por la legislación aplicable, para medios digitales, impresos, redes sociales y campañas comerciales de EL CESIONARIO."
        ),
        h2("CONTRAPRESTACIÓN"),
        p(
          "Como compensación única y total, EL CESIONARIO pagará la cantidad de {{monto_total}} {{moneda}} mediante {{forma_pago}}."
        ),
        h2("GARANTÍA DE ORIGINALIDAD"),
        p(
          "EL CEDENTE declara ser titular legítimo de los derechos cedidos y que su uso no infringe derechos de terceros."
        ),
        h2("JURISDICCIÓN Y LEY APLICABLE"),
        p(
          "Para todo lo relativo a este instrumento, las partes se someten a las leyes y tribunales de {{ciudad_jurisdiccion}}."
        ),
      ],
    },
  },
  {
    name: "Constancia de Trabajo / Carta Laboral",
    description:
      "Certificación oficial de relación laboral, cargo, antigüedad y remuneración para colaboradores o equipo.",
    category: "laboral",
    country: "MX",
    language: "es",
    optional_sections: {
      ...DEFAULT_OPTIONAL_SECTIONS,
      cover_page: false,
      payment: false,
      deliverables: false,
      confidentiality: false,
      intellectual_property: false,
      termination: false,
      jurisdiction: false,
    },
    content_json: {
      type: "doc",
      content: [
        h1("CONSTANCIA DE TRABAJO"),
        p("A quien corresponda:"),
        p(
          "Por medio de la presente, {{empresa_nombre}}, con identificación fiscal {{empresa_rfc_nif}} y domicilio en {{empresa_direccion}}, hace constar que:"
        ),
        p(
          "{{empleado_nombre}}, identificado(a) con documento {{empleado_documento}}, presta sus servicios profesionales en nuestra agencia desempeñando el cargo de {{empleado_cargo}} desde el {{fecha_inicio}} bajo la modalidad de {{tipo_contrato}}."
        ),
        p(
          "Durante el desempeño de sus funciones, ha demostrado responsabilidad, compromiso y cumplimiento en las actividades asignadas, percibiendo una remuneración mensual de {{salario}} {{moneda}}."
        ),
        p(
          "Se expide la presente constancia a solicitud de la persona interesada para los fines legales y administrativos que estime convenientes, en {{ciudad_jurisdiccion}}, a {{fecha_actual}}."
        ),
        p(""),
        p("Atentamente,"),
      ],
    },
  },
  {
    name: "Acta de Entrega y Conformidad de Proyecto",
    description:
      "Documento formal de cierre y recepción conforme de entregables, campañas o desarrollo digital.",
    category: "agencia",
    country: "MX",
    language: "es",
    optional_sections: { ...DEFAULT_OPTIONAL_SECTIONS },
    content_json: {
      type: "doc",
      content: [
        h1("ACTA DE ENTREGA Y CONFORMIDAD DE PROYECTO"),
        p("En {{ciudad_jurisdiccion}}, a {{fecha_actual}}."),
        h2("PARTES INTERVINIENTES"),
        p(
          "AGENCIA / PRESTADOR: {{empresa_nombre}}, representada por {{empresa_representante}}."
        ),
        p(
          "CLIENTE / RECEPTOR: {{cliente_nombre}} ({{cliente_empresa}}), con correo {{cliente_email}}."
        ),
        h2("OBJETO DEL ACTA"),
        p(
          "Se deja constancia formal de la entrega total y revisión satisfactoria de los entregables correspondientes al proyecto: {{nombre_proyecto}}."
        ),
        h2("ENTREGABLES RECIBIDOS"),
        p("{{lista_entregables}}"),
        h2("CONFORMIDAD Y CIERRE"),
        p(
          "EL CLIENTE declara haber recibido y verificado los entregables descritos a su entera satisfacción, dando por concluida la fase de entrega correspondiente."
        ),
      ],
    },
  },
  {
    name: "Carta de Autorización / Certificación",
    description:
      "Documento formal para autorizar gestiones, accesos de marca, representación o certificaciones oficiales.",
    category: "legal",
    country: "MX",
    language: "es",
    optional_sections: {
      ...DEFAULT_OPTIONAL_SECTIONS,
      cover_page: false,
      payment: false,
      deliverables: false,
    },
    content_json: {
      type: "doc",
      content: [
        h1("CARTA DE AUTORIZACIÓN"),
        p("En {{ciudad_jurisdiccion}}, a {{fecha_actual}}."),
        p("A quien corresponda:"),
        p(
          "Por medio de la presente, {{empresa_nombre}}, representada por {{empresa_representante}}, con identificación fiscal {{empresa_rfc_nif}} y domicilio en {{empresa_direccion}}, autoriza expresamente a {{persona_autorizada}} (documento {{documento_autorizado}}) para realizar las siguientes gestiones o representaciones:"
        ),
        p("{{detalle_autorizacion}}"),
        p(
          "La presente autorización tendrá vigencia desde {{fecha_inicio}} hasta {{fecha_fin}}, salvo revocación expresa por escrito."
        ),
      ],
    },
  },
];
