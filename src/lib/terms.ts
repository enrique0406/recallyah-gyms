// Términos y Condiciones de Recallyah Board (el panel para gimnasios).
// Aparte de los de la app personal de Recallyah. Trato de usted.
// Los **asteriscos** se muestran en negrita.

export type TermsBlock = { t: 'h' | 'p' | 'li'; text: string }

export const TERMS_VERSION = '1.0'
export const TERMS_UPDATED = '19 de octubre de 2026'
export const TERMS_CONTACT_EMAIL = 'recalliaofficial@gmail.com'
export const TERMS_CONTACT_WHATSAPP = '+506 8664 4108'

export const TERMS_TITLE = 'Términos y Condiciones de Recallyah Board'

export const TERMS: TermsBlock[] = [
  {
    t: 'p',
    text: 'Estos términos regulan el uso de **Recallyah Board**, el panel con el que un gimnasio administra sus clientes, mensualidades, rutinas y clases. Al crear su cuenta o usar el panel, usted acepta estos términos en nombre de su gimnasio.',
  },

  { t: 'h', text: 'Qué es Recallyah Board' },
  {
    t: 'p',
    text: 'Es una herramienta para llevar el orden de su gimnasio: ver quién tiene la mensualidad al día, asignar rutinas que sus clientes reciben en la app de Recallyah, programar clases y manejar varios gimnasios desde un solo lugar. **Recallyah Board lleva el registro de los pagos, pero no cobra ni recibe el dinero de las mensualidades**: eso sigue pasando entre su gimnasio y sus clientes.',
  },

  { t: 'h', text: 'Quién puede usarlo' },
  {
    t: 'p',
    text: 'Puede crear una cuenta una persona mayor de edad que sea dueña del gimnasio o tenga autoridad para contratar el servicio en su nombre. Cada cuenta puede crear un gimnasio por su cuenta; los demás gimnasios se agregan dentro del panel.',
  },

  { t: 'h', text: 'Su cuenta y su equipo' },
  { t: 'li', text: 'El **jefe** es la cuenta principal. Puede sumar personal como **gerente** o **entrenador** y elegir qué puede hacer cada persona.' },
  { t: 'li', text: 'Cuando usted suma a alguien, el sistema genera una contraseña fácil que usted le entrega. Cada persona debe cuidar su contraseña; lo que se haga con su cuenta se considera hecho por ella.' },
  { t: 'li', text: 'Usted es responsable de quitar el acceso a quien deje de trabajar en el gimnasio.' },

  { t: 'h', text: 'Los datos de sus clientes' },
  { t: 'li', text: 'El gimnasio es el **responsable** de los datos de sus clientes que registra o importa: nombre, contacto, documento, pagos, rutinas y medidas (por ejemplo, de InBody).' },
  { t: 'li', text: 'Usted declara que tiene el **permiso de sus clientes** para registrar esos datos, incluidos los de salud y las medidas, que son datos sensibles.' },
  { t: 'li', text: 'Use esos datos solo para administrar su gimnasio. Recallyah los guarda y los muestra a su personal autorizado; no los vende ni los usa para publicidad.' },
  { t: 'li', text: 'Al importar un archivo de Excel, usted responde porque los datos sean verdaderos. Los clientes con datos incompletos quedan en **«Por revisar»** hasta que usted los complete.' },
  { t: 'li', text: 'El gimnasio **no ve las notas ni los hábitos que sus clientes crean por su cuenta** en la app; solo ve las rutinas que usted les asigna y su avance en ellas.' },

  { t: 'h', text: 'Mensualidades y pagos' },
  { t: 'li', text: 'Para confirmar un pago hace falta la **contraseña del jefe o de un gerente**. Los entrenadores no pueden confirmar pagos.' },
  { t: 'li', text: 'Cada pago guarda quién lo registró, quién lo autorizó, el monto y la fecha. Un pago se puede deshacer solo durante el **minuto** siguiente a registrarlo.' },
  { t: 'li', text: 'Usted es responsable de que los montos y vencimientos que anota correspondan a lo que realmente cobró.' },

  { t: 'h', text: 'Altas y bajas de clientes' },
  {
    t: 'p',
    text: '**Un cliente que se agrega no se puede eliminar hasta el mes siguiente.** Esto evita perder el cobro del mes en curso y mantiene ordenado el historial.',
  },
  { t: 'li', text: 'Para sacar a un cliente, primero se le da de **baja**: sigue activo hasta el último día del mes y desde el mes siguiente se puede eliminar.' },
  { t: 'li', text: 'Mientras tanto, la baja se puede **cancelar**. Un cliente eliminado se puede restaurar.' },

  { t: 'h', text: 'Prueba gratis y precio' },
  { t: 'li', text: 'La prueba gratis dura **14 días** y no tiene costo ni compromiso.' },
  { t: 'li', text: 'Después, el precio depende de la cantidad de clientes y de gimnasios. Cada gimnasio tiene su propio plan. **Antes de cobrarle algo, el equipo de Recallyah le informa el precio** y usted decide si continúa.' },
  { t: 'li', text: 'Si una cuenta de pago queda sin pagar, Recallyah puede pasarla a modo de solo lectura o suspenderla, siempre avisándole antes. Sus datos no se borran por eso.' },

  { t: 'h', text: 'Recallyah Pro para sus clientes' },
  { t: 'p', text: 'Mientras un cliente esté activo en su gimnasio, recibe **Recallyah Pro incluido** en la app. Cuando deja de estar activo, conserva el Pro **un mes más** y después termina.' },

  { t: 'h', text: 'Su contenido' },
  {
    t: 'p',
    text: 'Las rutinas, ejercicios, clases y textos que usted crea son suyos. Nos autoriza a guardarlos y mostrarlos a su personal y a sus clientes en la app, que es justamente el servicio. Las rutinas son responsabilidad del gimnasio y de sus entrenadores: **Recallyah no da asesoría médica ni de entrenamiento**.',
  },

  { t: 'h', text: 'Uso aceptable' },
  { t: 'li', text: 'No use el panel para fines ilegales ni para registrar datos de personas que no le dieron permiso.' },
  { t: 'li', text: 'No intente entrar a cuentas o gimnasios que no son suyos, ni copiar o redistribuir el panel o la app.' },
  { t: 'li', text: 'No use el servicio para enviar mensajes no deseados a sus clientes.' },

  { t: 'h', text: 'Disponibilidad y respaldo' },
  { t: 'p', text: 'Hacemos lo posible por que el panel funcione siempre, pero puede haber interrupciones o mantenimientos. Le recomendamos **exportar a Excel** su lista de clientes de vez en cuando como respaldo propio.' },

  { t: 'h', text: 'Terminar el servicio' },
  { t: 'li', text: 'Usted puede dejar de usar Recallyah Board cuando quiera, escribiéndonos.' },
  { t: 'li', text: 'Recallyah puede suspender una cuenta que incumpla estos términos o ponga en riesgo a otras personas.' },
  { t: 'li', text: 'Si usted se va, puede pedirnos sus datos exportados y que eliminemos los del gimnasio. Sus clientes pierden las rutinas del gimnasio en la app, pero siguen con su cuenta personal.' },

  { t: 'h', text: 'Cambios en estos términos' },
  { t: 'p', text: 'Si cambiamos estos términos, actualizaremos la fecha y la versión de arriba y le avisaremos por el panel o por correo. Seguir usando el panel después del aviso significa que los acepta.' },

  { t: 'h', text: 'Contacto' },
  { t: 'p', text: `Para cualquier consulta o reclamo, escríbanos a **${TERMS_CONTACT_EMAIL}** o por WhatsApp al **${TERMS_CONTACT_WHATSAPP}**. Le atiende el equipo de Recallyah.` },
]
