// Ondine — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Ondine
import QtQuick
import QtQuick.Shapes
import "Ias.js" as Ias

// La goutte d'Ondine, à la couleur de l'IA dont il est question (palette dans Ias.js).
Item {
    id: g
    // dort | veille | pense | alerte | content
    property string humeur: "veille"
    property point regard: Qt.point(0, 0)
    property bool anime: true
    property string couleur: "bleue"
    readonly property var teintes: Ias.TEINTES[couleur] ?? Ias.TEINTES.bleue
    readonly property real u: width / 100
    implicitWidth: 40
    implicitHeight: 40

    readonly property real creux: humeur === "content" ? 10 : humeur === "alerte" ? -3 : 4
    property real clin: 1
    property real souffle: 0
    property real saut: 0

    SequentialAnimation on souffle {
        running: g.anime && g.visible
        loops: Animation.Infinite
        NumberAnimation { to: 1; duration: g.humeur === "pense" ? 650 : 1900; easing.type: Easing.InOutSine }
        NumberAnimation { to: 0; duration: g.humeur === "pense" ? 650 : 1900; easing.type: Easing.InOutSine }
    }
    Timer {
        interval: 3800; repeat: true
        running: g.anime && g.visible && g.humeur !== "dort"
        onTriggered: battement.restart()
    }
    SequentialAnimation {
        id: battement
        NumberAnimation { target: g; property: "clin"; to: 0.08; duration: 70 }
        NumberAnimation { target: g; property: "clin"; to: 1; duration: 110 }
    }
    SequentialAnimation {
        id: bond
        loops: 2
        NumberAnimation { target: g; property: "saut"; to: 1; duration: 150; easing.type: Easing.OutQuad }
        NumberAnimation { target: g; property: "saut"; to: 0; duration: 190; easing.type: Easing.InQuad }
    }
    onHumeurChanged: if (humeur === "content" || humeur === "alerte") bond.restart()

    Item {
        id: corps
        width: 100; height: 100
        transformOrigin: Item.TopLeft
        scale: g.u
        y: -g.saut * 14 * g.u

        Item {
            anchors.fill: parent
            transform: [
                Scale { origin.x: 50; origin.y: 96; xScale: 1 + 0.035 * g.souffle; yScale: 1 - 0.035 * g.souffle },
                Rotation { origin.x: 50; origin.y: 96; angle: g.humeur === "pense" ? (g.souffle - 0.5) * 9 : 0 }
            ]
            Shape {
                anchors.fill: parent
                preferredRendererType: Shape.CurveRenderer
                ShapePath {
                    strokeColor: Qt.rgba(1, 1, 1, 0.75); strokeWidth: 2.5
                    fillGradient: LinearGradient {
                        x1: 34; y1: 6; x2: 66; y2: 96
                        GradientStop { position: 0; color: g.teintes[0] }
                        GradientStop { position: 0.45; color: g.teintes[1] }
                        GradientStop { position: 1; color: g.teintes[2] }
                    }
                    startX: 50; startY: 4
                    PathCubic { x: 88; y: 62; control1X: 55; control1Y: 22; control2X: 88; control2Y: 38 }
                    PathCubic { x: 50; y: 96; control1X: 88; control1Y: 82; control2X: 71; control2Y: 96 }
                    PathCubic { x: 12; y: 62; control1X: 29; control1Y: 96; control2X: 12; control2Y: 82 }
                    PathCubic { x: 50; y: 4; control1X: 12; control1Y: 38; control2X: 45; control2Y: 22 }
                }
                // Une vague intérieure, comme sur le fond d'écran.
                ShapePath {
                    strokeColor: "transparent"
                    fillColor: Qt.rgba(1, 1, 1, 0.2)
                    startX: 15; startY: 74
                    PathCubic { x: 85; y: 74; control1X: 36; control1Y: 62; control2X: 60; control2Y: 88 }
                    PathCubic { x: 50; y: 94; control1X: 80; control1Y: 88; control2X: 66; control2Y: 94 }
                    PathCubic { x: 15; y: 74; control1X: 34; control1Y: 94; control2X: 20; control2Y: 88 }
                }
            }
            Rectangle { x: 27; y: 38; width: 8; height: 14; radius: 4; rotation: 28; color: Qt.rgba(1, 1, 1, 0.55) }

            Repeater {
                model: [35, 65]
                Rectangle {
                    required property real modelData
                    readonly property bool ferme: g.humeur === "dort"
                    width: ferme ? 14 : 11
                    height: ferme ? 3 : (g.humeur === "alerte" ? 19 : 16) * g.clin
                    radius: width / 2
                    color: "#26304a"
                    x: modelData - width / 2 + (ferme ? 0 : g.regard.x * 5)
                    y: 60 - height / 2 + (ferme ? 2 : g.regard.y * 4)
                    Behavior on x { NumberAnimation { duration: 90 } }
                    Rectangle {
                        visible: !parent.ferme && g.clin > 0.6
                        x: 5.5; y: 3; width: 4; height: 4; radius: 2; color: "white"
                    }
                }
            }
            Repeater {
                model: [23, 77]
                Rectangle {
                    required property real modelData
                    x: modelData - 5; y: 69; width: 10; height: 6; radius: 3
                    color: ["orange", "rouge", "rose", "ambre"].includes(g.couleur) ? "#ffc3a8" : "#f0a8c8"; opacity: 0.7
                }
            }
            Shape {
                anchors.fill: parent
                preferredRendererType: Shape.CurveRenderer
                visible: g.humeur !== "dort"
                ShapePath {
                    strokeColor: "#26304a"; strokeWidth: 3; fillColor: "transparent"; capStyle: ShapePath.RoundCap
                    startX: 44; startY: 74
                    PathQuad { x: 56; y: 74; controlX: 50; controlY: 74 + g.creux }
                }
            }
        }
    }
}
