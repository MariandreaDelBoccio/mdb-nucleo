# núcleo

Estudio ficticio de pilates reformer en Gràcia, Barcelona. Pieza 10: la web de un negocio de barrio en la que lo principal es la reserva. Eliges día, clase y tu reformer dentro de una sala 3D iluminada por el sol real de Gràcia a la hora de tu clase.

## Promesa

Antes de ir ya sabes dónde vas a estar: qué máquina, junto a qué ventana y con qué luz.

## Flujo

1. **Día.** Los próximos siete días, empezando por "Hoy".
2. **Clase.** Hora, tipo, nivel, instructor y plazas libres. Si está completa, puedes apuntarte a la lista de espera.
3. **Reformer.** Se elige en la sala 3D o en el plano. Los dos muestran el mismo estado: libre, ocupado y tu sitio. La sala se ve como estará a esa hora: el sol de la tarde entra por los ventanales, por la mañana la luz es fría y de noche se encienden las lámparas. Un aviso dice a qué hora amanece o se pone el sol ese día.
4. **Datos.** Nombre y correo, con los errores junto a cada campo.
5. **Confirmación.** Reformer asignado, botón para añadir la clase al calendario (.ics) y opción de cancelar.

Debajo de la reserva están las clases (con la carga de muelles de cada una), los precios, el equipo, el estudio, un mapa ilustrado para llegar y las preguntas frecuentes. Cada botón "Reservar" de esas secciones elige la próxima sesión real de esa clase o de ese instructor y te lleva a la sala con ella seleccionada.

## Qué demuestra

La reserva como experiencia de marca y no como un widget de terceros. La posición del sol se calcula con la aproximación de la NOAA para las coordenadas del estudio, con el horario de verano de Madrid. La dirección, el color y la intensidad de la luz dependen de la fecha y la hora de cada clase. La sala, los reformers y la luz están hechos en código con Three.js, sin modelos externos. El plano y la sala comparten estado; si no hay WebGL, el plano sigue funcionando.

## Paleta

| Nombre | Hex | Uso |
| --- | --- | --- |
| Sand | `#ECE5DA` | Fondo |
| Paper | `#F7F3EC` | Tarjetas |
| Cocoa | `#2A211C` | Texto |
| Muted | `#74685E` | Texto secundario |
| Moss | `#46563C` | Botones, banda final |
| Apricot | `#EC9358` | Logo, tu sitio, sol |
| Apricot soft | `#F6D6BD` | Oferta de primera clase |
| Sage | `#8FA081` | Plazas libres |

## Tipografía

- Titulares: Bricolage Grotesque
- UI: Instrument Sans

## Dirección

Un estudio de barrio cálido: arena, papel, musgo y albaricoque. La sala 3D es la protagonista. No hay fotos de stock de gente en mallas ni un horario en tabla. El punto del logo se repite como "tu sitio" en la sala, como el pin del mapa y como el sol de la banda final.

## Caso de estudio

### Problema
Casi todas las webs de estudios de pilates se parecen: fotos de stock, un horario en tabla y un botón que te manda a una app de reservas externa con una lista de horas. Lo que más preocupa a quien va por primera vez no aparece: dónde se va a poner, cómo es la sala y si la clase es para su nivel.

### Decisión de diseño
La reserva es el hero. En lugar de una lista, ves la sala tal como estará a la hora de tu clase y eliges tu reformer: junto a la ventana, al frente o al fondo. La luz sale del sol real, así que la sala de un sábado de junio a las 9:00 no se parece a la de un martes de diciembre a las 19:30. El estudio se siente concreto y de un sitio. El resto de la página no compite con la reserva, la alimenta: cada clase y cada instructor enseñan su próxima sesión con plazas, y un clic te lleva a ella.

### Decisión técnica
La escena de Three.js es procedural: sala, diez reformers, lámparas, planta y espejo. El espejo es una textura estilizada, porque un reflejo real desde esta cámara solo mostraba suelo. Unas paredes invisibles que proyectan sombra hacen que el sol solo entre por los ventanales, orientados a 235° (oeste-suroeste). Al cambiar de sesión, la luz se interpola. La sala se carga en un archivo aparte para que la página no espere a Three.js. Con `prefers-reduced-motion`, los cambios de luz y los saltos de scroll son instantáneos.

### Por qué una plantilla no puede
Un plugin de reservas te da una lista de horas. No puede enseñarte tu reformer, en tu estudio, con la luz de ese día a esa hora.

### Métricas objetivo
Reservar en menos de un minuto sin instrucciones y sin scroll horizontal a 390 px, en español o en inglés. El JS inicial ocupa unos 84 kB gzip; la sala 3D, unos 144 kB gzip más, en un archivo aparte.

### Límites conocidos
- Las reservas son una demo: no se envían a ningún sitio y se pierden al recargar.
- La ocupación es sintética pero estable: la misma sesión siempre muestra los mismos reformers ocupados.
- El modelo solar no tiene en cuenta los edificios de enfrente. En una calle estrecha de Gràcia, el sol bajo se taparía antes.
- El equipo no tiene fotos: se usan monogramas hasta tener retratos.
