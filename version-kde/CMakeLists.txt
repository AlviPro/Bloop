# Bloop — © 2026 AlviPro — licence MIT — https://github.com/AlviPro/Bloop
cmake_minimum_required(VERSION 3.22)
# Ce numéro déclenche les mises à jour automatiques : l'augmenter à chaque changement de cette version.
project(bloop VERSION 0.3.0 LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
if(NOT CMAKE_BUILD_TYPE)
  set(CMAKE_BUILD_TYPE Release)
endif()
add_compile_options(-Wall -Wextra)

find_package(Qt6 6.6 REQUIRED COMPONENTS Core Gui Widgets Network DBus Qml Quick QuickControls2)
find_package(KF6WindowSystem REQUIRED)
qt_standard_project_setup(REQUIRES 6.6)

# Petit programme lancé par les hooks des agents : QtCore/QtNetwork seulement, pour démarrer vite.
qt_add_executable(bloop-relais src/relais.cpp)
target_link_libraries(bloop-relais PRIVATE Qt6::Core Qt6::Network)

qt_add_executable(bloop
  src/main.cpp
  src/Commun.h
  src/Theme.h src/Theme.cpp
  src/Agents.h src/Agents.cpp
  src/Integrations.h src/Integrations.cpp
  src/Ile.h src/Ile.cpp
  src/Maj.h src/Maj.cpp
  src/Langue.h
  src/Raccourcis.h src/Raccourcis.cpp)
target_compile_definitions(bloop PRIVATE BLOOP_VERSION="${PROJECT_VERSION}")
qt_add_resources(bloop icone PREFIX / FILES donnees/bloop.svg donnees/anglais.js donnees/cle-publique.pem)
qt_add_qml_module(bloop
  URI Bloop
  VERSION 1.0
  RESOURCE_PREFIX /qt/qml
  QML_FILES
    qml/Main.qml qml/Goutte.qml qml/Vagues.qml qml/Bouton.qml qml/Interrupteur.qml
    qml/Demande.qml qml/PageAutres.qml qml/Attente.qml qml/Moteur.qml qml/PageDehors.qml qml/PageWeb.qml qml/SiteWeb.qml qml/Onglet.qml qml/PageClaude.qml qml/PageAgents.qml qml/PageReglages.qml qml/PageQuestion.qml qml/Choix.qml qml/Champ.qml
    qml/Ias.js qml/Catalogue.js qml/Saisie.js)
target_link_libraries(bloop PRIVATE
  Qt6::Core Qt6::Gui Qt6::Widgets Qt6::Network Qt6::DBus Qt6::Qml Qt6::Quick Qt6::QuickControls2
  KF6::WindowSystem)

include(GNUInstallDirs)
install(TARGETS bloop bloop-relais RUNTIME DESTINATION ${CMAKE_INSTALL_BINDIR})
install(FILES donnees/bloop.svg DESTINATION ${CMAKE_INSTALL_DATADIR}/icons/hicolor/scalable/apps)
configure_file(donnees/bloop.desktop.in bloop.desktop @ONLY)
install(FILES ${CMAKE_CURRENT_BINARY_DIR}/bloop.desktop DESTINATION ${CMAKE_INSTALL_DATADIR}/applications)
