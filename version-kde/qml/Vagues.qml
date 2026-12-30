// Ondine — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Ondine
import QtQuick
import QtQuick.Shapes

// Les vagues du fond d'écran ArchEpure Tahoe, en mouvement lent.
Item {
    id: v
    property bool anime: true
    property bool sombre: false
    clip: true

    component Vague: Shape {
        id: s
        property color teinte
        property real creux: 10
        property real niveau: 0.5
        property int duree: 14000
        property real phase: 0
        width: v.width * 2
        height: v.height
        preferredRendererType: Shape.CurveRenderer
        ShapePath {
            strokeColor: Qt.rgba(1, 1, 1, v.sombre ? 0.14 : 0.5)
            strokeWidth: 1
            fillColor: s.teinte
            PathPolyline {
                path: {
                    const pts = [], n = 80, l = v.width * 2
                    for (let i = 0; i <= n; ++i) {
                        const a = i / n * 4 * Math.PI + s.phase
                        pts.push(Qt.point(i / n * l, v.height * s.niveau + Math.sin(a) * s.creux + Math.sin(2 * a + 1) * s.creux * 0.25))
                    }
                    pts.push(Qt.point(l, v.height + 4), Qt.point(0, v.height + 4), pts[0])
                    return pts
                }
            }
        }
        NumberAnimation on x {
            from: 0; to: -v.width; duration: s.duree
            loops: Animation.Infinite; running: v.visible && v.width > 0; paused: running && !v.anime
        }
    }
    Vague { teinte: v.sombre ? "#4d8a7cc0" : "#80b9aee6"; niveau: 0.36; creux: v.height * 0.16; duree: 23000 }
    Vague { teinte: v.sombre ? "#4d4f8fae" : "#80a6d6e2"; niveau: 0.55; creux: v.height * 0.13; duree: 17000; phase: 2 }
    Vague { teinte: v.sombre ? "#594a78b8" : "#8c9cc6ef"; niveau: 0.74; creux: v.height * 0.1; duree: 13000; phase: 4 }
}
