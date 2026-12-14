import java.io.*;
import java.util.*;
import net.sf.openrocket.startup.*;
import net.sf.openrocket.plugin.PluginModule;
import net.sf.openrocket.document.*;
import net.sf.openrocket.rocketcomponent.*;
import net.sf.openrocket.rocketcomponent.position.*;
import net.sf.openrocket.material.Material;
import net.sf.openrocket.motor.*;
import net.sf.openrocket.database.motor.*;
import net.sf.openrocket.file.motor.GeneralMotorLoader;
import net.sf.openrocket.file.openrocket.OpenRocketSaver;
import net.sf.openrocket.file.GeneralRocketLoader;
import net.sf.openrocket.aerodynamics.*;
import net.sf.openrocket.masscalc.*;
import net.sf.openrocket.logging.*;
import net.sf.openrocket.simulation.*;
import net.sf.openrocket.util.Coordinate;
import net.sf.openrocket.util.Color;

/**
 * Gera o arquivo OpenRocket do foguete de 1 estagio 76 mm (Duck Rocket).
 * Uso:
 *   javac -cp OpenRocket-23.09.jar GerarOrk76.java
 *   java -cp OpenRocket-23.09.jar:. GerarOrk76 <pasta_do_projeto> [lastro_g]
 *   (precisa de tela: o banco de motores do OpenRocket abre uma janela de carregamento)
 * As massas das pecas impressas vem de stl/massas.json (volume do STL x 1,24 g/cm3).
 */
public class GerarOrk76 {
    static final double R = 0.038, WALL = 0.002, CPL_R = 0.0358, CPL_IR = 0.0338;
    static final double MMT_R = 0.0214, MMT_W = 0.002, MMT_L = 0.266;
    static final Material PLA = Material.newMaterial(Material.Type.BULK, "PLA (impresso)", 1240, true);
    static final Material NYLON = Material.newMaterial(Material.Type.SURFACE, "Ripstop nylon", 0.067, true);
    static Map<String, Double> G = new HashMap<>();

    static double g(String k) { return G.get(k) / 1000.0; }
    static void loadMasses(String f) throws Exception {
        String s = new String(java.nio.file.Files.readAllBytes(new File(f).toPath()));
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("\"(F\\d+)\":\\s*\\{[^}]*?\"g\":\\s*([0-9.]+)").matcher(s);
        while (m.find()) G.put(m.group(1), Double.parseDouble(m.group(2)));
    }
    static ThrustCurveMotor loadMotor(String path) throws Exception {
        try (InputStream in = new FileInputStream(path)) {
            return new GeneralMotorLoader().load(in, new File(path).getName()).get(0).build();
        }
    }
    static CenteringRing ring(String name, double len, double off) {
        CenteringRing c = new CenteringRing();
        c.setName(name);
        c.setOuterRadiusAutomatic(false); c.setInnerRadiusAutomatic(false);
        c.setOuterRadius(R - WALL); c.setInnerRadius(MMT_R); c.setLength(len);
        c.setMaterial(PLA); c.setAxialMethod(AxialMethod.BOTTOM); c.setAxialOffset(off);
        return c;
    }
    static MassComponent mass(String name, double kg, double len, AxialMethod m, double off, MassComponent.MassComponentType t) {
        MassComponent c = new MassComponent();
        c.setName(name); c.setComponentMass(kg); c.setLength(len); c.setRadius(0.015);
        c.setAxialMethod(m); c.setAxialOffset(off);
        if (t != null) c.setMassComponentType(t);
        return c;
    }
    static RailButton guide(String name, double off) {
        RailButton b = new RailButton();
        b.setName(name);
        b.setOuterDiameter(0.0096); b.setInnerDiameter(0.0056);
        b.setTotalHeight(0.0104); b.setBaseHeight(0.006); b.setFlangeHeight(0.002); b.setScrewHeight(0);
        b.setAngleOffset(Math.toRadians(45));
        b.setAxialMethod(AxialMethod.TOP); b.setAxialOffset(off);
        b.setMaterial(PLA);
        b.setOverrideMass(0.002); b.setMassOverridden(true);
        return b;
    }

    public static void main(String[] a) throws Exception {
        GuiModule gm = new GuiModule();
        com.google.inject.Injector inj = com.google.inject.Guice.createInjector(gm, new PluginModule());
        Application.setInjector(inj);
        gm.startLoader();

        String dir = a[0];
        double ballast = a.length > 1 ? Double.parseDouble(a[1]) / 1000.0 : 0;
        loadMasses(dir + "/stl/massas.json");
        ThrustCurveMotor knsu = loadMotor(dir + "/motores/KNSU_38x250_H200.eng");

        OpenRocketDocument doc = OpenRocketDocumentFactory.createNewRocket();
        Rocket rocket = doc.getRocket();
        rocket.setName("Duck Rocket 76 - 1 estagio, 1,20 m");
        rocket.setDesigner("Duck Rocket - projeto parametrico impresso em 3D");
        rocket.setRevision("v1.0");
        AxialStage st = (AxialStage) rocket.getChild(0);
        st.setName("Foguete");

        // ---------------- Coifa Von Karman ----------------
        NoseCone nose = new NoseCone();
        nose.setName("F01+F02 Coifa Von Karman (2 pecas) + F03 tampa");
        nose.setShapeType(Transition.Shape.HAACK);
        nose.setShapeParameter(0.0);           // C = 0 -> Von Karman (LD-Haack)
        nose.setLength(0.280);
        nose.setAftRadiusAutomatic(false); nose.setAftRadius(R);
        nose.setThickness(WALL);
        nose.setAftShoulderRadius(CPL_R); nose.setAftShoulderLength(0.050);
        nose.setAftShoulderThickness(WALL); nose.setAftShoulderCapped(true);
        nose.setMaterial(PLA);
        nose.setColor(new Color(215, 30, 25));
        nose.setOverrideMass(g("F01") + g("F02") + g("F03")); nose.setMassOverridden(true);
        st.addChild(nose);
        nose.addChild(mass("Olhal M6 + porca (coifa)", 0.018, 0.02, AxialMethod.BOTTOM, 0.045, MassComponent.MassComponentType.RECOVERYHARDWARE));
        if (ballast > 0)
            nose.addChild(mass("Lastro (chumbo + epoxi na ponta)", ballast, 0.03, AxialMethod.TOP, 0.10, MassComponent.MassComponentType.MASSCOMPONENT));

        // ---------------- Tubo superior: baia do paraquedas ----------------
        BodyTube up = new BodyTube();
        up.setName("F04+F05 Tubo superior - baia do paraquedas");
        up.setOuterRadiusAutomatic(false); up.setOuterRadius(R); up.setThickness(WALL); up.setLength(0.300);
        up.setMaterial(PLA); up.setColor(new Color(245, 245, 245));
        up.setOverrideMass(g("F04") + g("F05")); up.setMassOverridden(true);
        st.addChild(up);

        Parachute chute = new Parachute();
        chute.setName("Paraquedas 110 cm (ripstop, 8 cordas)");
        chute.setDiameter(1.10); chute.setLineCount(8); chute.setLineLength(1.0);
        chute.setCDAutomatic(false); chute.setCD(0.8);
        chute.setMaterial(NYLON);
        chute.setLength(0.090); chute.setRadiusAutomatic(false); chute.setRadius(0.030);
        chute.setAxialMethod(AxialMethod.TOP); chute.setAxialOffset(0.060);
        chute.setOverrideMass(0.085); chute.setMassOverridden(true);
        up.addChild(chute);
        DeploymentConfiguration dc = chute.getDeploymentConfigurations().getDefault();
        dc.setDeployEvent(DeploymentConfiguration.DeployEvent.APOGEE);
        dc.setDeployDelay(1.0);

        ShockCord cord = new ShockCord();
        cord.setName("Cordao de choque kevlar/nylon 4 m");
        cord.setCordLength(4.0); cord.setLength(0.05); cord.setRadiusAutomatic(false); cord.setRadius(0.025);
        cord.setAxialMethod(AxialMethod.TOP); cord.setAxialOffset(0.150);
        cord.setOverrideMass(0.035); cord.setMassOverridden(true);
        up.addChild(cord);
        up.addChild(mass("Protetor de nomex", 0.020, 0.03, AxialMethod.TOP, 0.200, MassComponent.MassComponentType.RECOVERYHARDWARE));

        // ---------------- Banda + baia eletronica ----------------
        double bandMass = Math.PI * (0.038 * 0.038 - 0.0358 * 0.0358) * 0.020 * 1240;
        BodyTube band = new BodyTube();
        band.setName("F06 Banda da baia eletronica (furos de pressao)");
        band.setOuterRadiusAutomatic(false); band.setOuterRadius(R); band.setThickness(R - CPL_R); band.setLength(0.020);
        band.setMaterial(PLA); band.setColor(new Color(25, 25, 30));
        band.setOverrideMass(bandMass); band.setMassOverridden(true);
        st.addChild(band);

        TubeCoupler avb = new TubeCoupler();
        avb.setName("F06 Baia eletronica (acoplador 160 mm)");
        avb.setOuterRadiusAutomatic(false); avb.setOuterRadius(CPL_R); avb.setThickness(WALL); avb.setLength(0.160);
        avb.setMaterial(PLA); avb.setAxialMethod(AxialMethod.MIDDLE); avb.setAxialOffset(0);
        avb.setOverrideMass(g("F06") - bandMass); avb.setMassOverridden(true);
        band.addChild(avb);
        Bulkhead b1 = new Bulkhead();
        b1.setName("F07 Tampa superior da baia (olhal M6)");
        b1.setOuterRadiusAutomatic(false); b1.setOuterRadius(CPL_IR); b1.setLength(0.008);
        b1.setMaterial(PLA); b1.setAxialMethod(AxialMethod.TOP); b1.setAxialOffset(0);
        b1.setOverrideMass(g("F07")); b1.setMassOverridden(true);
        avb.addChild(b1);
        Bulkhead b2 = new Bulkhead();
        b2.setName("F07 Tampa inferior da baia");
        b2.setOuterRadiusAutomatic(false); b2.setOuterRadius(CPL_IR); b2.setLength(0.008);
        b2.setMaterial(PLA); b2.setAxialMethod(AxialMethod.BOTTOM); b2.setAxialOffset(0);
        b2.setOverrideMass(g("F07")); b2.setMassOverridden(true);
        avb.addChild(b2);
        avb.addChild(mass("F08 Treno da eletronica", g("F08"), 0.14, AxialMethod.MIDDLE, 0, MassComponent.MassComponentType.MASSCOMPONENT));
        avb.addChild(mass("Computador de voo (ESP32/Arduino + BMP390 + IMU + MOSFET)", 0.045, 0.06, AxialMethod.MIDDLE, -0.02, MassComponent.MassComponentType.FLIGHTCOMPUTER));
        avb.addChild(mass("Bateria LiPo 2S 450 mAh", 0.032, 0.055, AxialMethod.MIDDLE, 0.03, MassComponent.MassComponentType.BATTERY));
        avb.addChild(mass("Barras M4, porcas, olhal M6, chave, fios", 0.065, 0.14, AxialMethod.MIDDLE, 0, MassComponent.MassComponentType.RECOVERYHARDWARE));

        // ---------------- Secao do motor ----------------
        BodyTube low = new BodyTube();
        low.setName("F13+F05+F09+F10 Secao do motor (fin can)");
        low.setOuterRadiusAutomatic(false); low.setOuterRadius(R); low.setThickness(WALL); low.setLength(0.600);
        low.setMaterial(PLA); low.setColor(new Color(245, 245, 245));
        st.addChild(low);

        InnerTube mmt = new InnerTube();
        mmt.setName("Porta-motor 38 mm (impresso na F09/F10)");
        mmt.setOuterRadius(MMT_R); mmt.setThickness(MMT_W); mmt.setLength(MMT_L);
        mmt.setMaterial(PLA);
        mmt.setAxialMethod(AxialMethod.BOTTOM); mmt.setAxialOffset(0);
        mmt.setMotorMount(true); mmt.setMotorOverhang(0);
        low.addChild(mmt);
        CenteringRing r1 = ring("Anel traseiro (F10)", 0.008, 0);
        CenteringRing r2 = ring("Anel centralizador (F10)", 0.006, -0.139);
        CenteringRing r3 = ring("Anel dianteiro + batente (F09)", 0.006, -0.260);
        low.addChild(r1); low.addChild(r2); low.addChild(r3);

        TrapezoidFinSet fins = new TrapezoidFinSet();
        fins.setName("F11 Aletas (4x, PLA 2,5 mm, enfiadas ate o porta-motor)");
        fins.setFinCount(4);
        fins.setRootChord(0.140); fins.setTipChord(0.055); fins.setHeight(0.070); fins.setSweep(0.075);
        fins.setThickness(0.0025);
        fins.setCrossSection(FinSet.CrossSection.AIRFOIL);
        fins.setMaterial(PLA); fins.setColor(new Color(25, 25, 30));
        fins.setAxialMethod(AxialMethod.BOTTOM); fins.setAxialOffset(-0.008);
        fins.setTabHeight(0.0163); fins.setTabLength(0.104);
        fins.setTabOffsetMethod(AxialMethod.TOP); fins.setTabOffset(0.030);
        fins.setOverrideMass(4 * g("F11")); fins.setMassOverridden(true);
        low.addChild(fins);

        low.addChild(guide("Guia de trilho dianteira (F13)", 0.039));
        low.addChild(guide("Guia de trilho traseira (F10)", 0.561));
        low.addChild(mass("F12 retentor + F14 espacador + parafusos", g("F12") + g("F14") + 0.006, 0.01, AxialMethod.BOTTOM, 0, null));
        low.addChild(mass("Epoxi, primer e tinta", 0.070, 0.5, AxialMethod.MIDDLE, 0, null));

        // calibra: (tubo + porta-motor + aneis) = STL de F13 + F05 + F09 + F10
        rocket.update();
        double target = g("F13") + g("F05") + g("F09") + g("F10");
        double inner = mmt.getMass() + r1.getMass() + r2.getMass() + r3.getMass();
        low.setOverrideMass(target - inner); low.setMassOverridden(true);
        System.out.printf(Locale.US, "calibrado secao do motor: tubo %.1f g + internos %.1f g = %.1f g (STL)%n", (target - inner) * 1000, inner * 1000, target * 1000);

        // ---------------- Motores / configuracoes ----------------
        FlightConfigurationId fKnsu = addConfig(rocket, mmt, knsu);
        List<FlightConfigurationId> extra = new ArrayList<>();
        List<String> extraNames = new ArrayList<>();
        ThrustCurveMotorSetDatabase db = Application.getThrustCurveMotorSetDatabase();
        String[][] want = {{"AeroTech", "H178DM"}, {"Cesaroni", "H153"}, {"AeroTech", "H242T"}};
        for (String[] w : want) {
            ThrustCurveMotor best = null;
            for (ThrustCurveMotorSet set : db.getMotorSets())
                for (ThrustCurveMotor m : set.getMotors())
                    if (m.getManufacturer().getDisplayName().startsWith(w[0]) && m.getDesignation().equals(w[1]) && Math.abs(m.getDiameter() - 0.038) < 0.001 && m.getLength() <= 0.256)
                        if (best == null) best = m;
            if (best != null) {
                extra.add(addConfig(rocket, mmt, best));
                extraNames.add(best.getManufacturer().getDisplayName() + " " + best.getDesignation());
                System.out.printf(Locale.US, "motor comercial: %s %s  %.0f N.s  L=%.0f mm  m=%.0f g%n", best.getManufacturer().getDisplayName(), best.getDesignation(), best.getTotalImpulseEstimate(), best.getLength() * 1000, best.getLaunchMass() * 1000);
            } else System.out.println("nao encontrado no banco: " + w[1]);
        }
        rocket.setSelectedConfiguration(fKnsu);
        rocket.update();

        report("KNSU H200", rocket.getFlightConfiguration(fKnsu));
        for (int i = 0; i < extra.size(); i++) report(extraNames.get(i), rocket.getFlightConfiguration(extra.get(i)));

        // ---------------- Simulacoes ----------------
        csv = new File(dir + "/ferramentas/voo_knsu_sem_vento.csv");
        sim(doc, rocket, fKnsu, "KNSU H200 - sem vento (trilho 1,5 m)", 0);
        sim(doc, rocket, fKnsu, "KNSU H200 - vento 3 m/s", 3);
        sim(doc, rocket, fKnsu, "KNSU H200 - vento 5 m/s", 5);
        for (int i = 0; i < extra.size(); i++) sim(doc, rocket, extra.get(i), extraNames.get(i) + " - vento 3 m/s", 3);

        File out = new File(dir + "/Foguete_1_Estagio_76mm.ork");
        StorageOptions so = new StorageOptions();
        so.setSaveSimulationData(true);
        try (OutputStream os = new FileOutputStream(out)) {
            new OpenRocketSaver().save(os, doc, so, new WarningSet(), new ErrorSet());
        }
        System.out.println("Salvo: " + out + " (" + out.length() + " bytes)");
        GeneralRocketLoader ld = new GeneralRocketLoader(out);
        OpenRocketDocument d2 = ld.load();
        System.out.println("Recarregado OK: " + d2.getRocket().getName() + " sims=" + d2.getSimulations().size() + " avisos=" + ld.getWarnings());
        System.exit(0);
    }

    static FlightConfigurationId addConfig(Rocket rocket, InnerTube mm, Motor m) {
        FlightConfigurationId id = new FlightConfigurationId();
        rocket.createFlightConfiguration(id);
        MotorConfiguration mc = new MotorConfiguration(mm, id);
        mc.setMotor(m);
        mc.setEjectionDelay(Motor.PLUGGED_DELAY);
        mc.setIgnitionEvent(IgnitionEvent.LAUNCH);
        mm.setMotorConfig(mc, id);
        return id;
    }

    static void sim(OpenRocketDocument doc, Rocket rocket, FlightConfigurationId id, String name, double wind) throws Exception {
        Simulation s = new Simulation(doc, rocket);
        s.setName(name);
        s.setFlightConfigurationId(id);
        SimulationOptions o = s.getOptions();
        o.setLaunchRodLength(1.5);
        o.setLaunchRodAngle(Math.toRadians(5));
        o.setWindSpeedAverage(wind);
        o.setWindSpeedDeviation(wind * 0.2);
        o.setLaunchAltitude(0);
        doc.addSimulation(s);
        s.simulate();
        FlightData d = s.getSimulatedData();
        System.out.printf(Locale.US, "SIM [%s]: apogeu=%.0f m  vmax=%.1f m/s (Mach %.2f)  amax=%.0f m/s2  saida trilho=%.1f m/s  t_apogeu=%.1f s  v_abertura=%.1f m/s  v_descida=%.1f m/s  t_voo=%.0f s%n",
            name, d.getMaxAltitude(), d.getMaxVelocity(), d.getMaxMachNumber(), d.getMaxAcceleration(), d.getLaunchRodVelocity(), d.getTimeToApogee(), d.getDeploymentVelocity(), d.getGroundHitVelocity(), d.getFlightTime());
        for (Warning w : s.getSimulatedWarnings()) System.out.println("   aviso: " + w);
        if (csv != null) {   // dados do 1o voo para o grafico
            FlightDataBranch b = d.getBranch(0);
            FlightDataType[] ty = {FlightDataType.TYPE_TIME, FlightDataType.TYPE_ALTITUDE, FlightDataType.TYPE_VELOCITY_TOTAL,
                FlightDataType.TYPE_ACCELERATION_TOTAL, FlightDataType.TYPE_THRUST_FORCE, FlightDataType.TYPE_STABILITY, FlightDataType.TYPE_MACH_NUMBER};
            try (PrintWriter pw = new PrintWriter(csv)) {
                pw.println("t,alt,vel,acc,thrust,stab,mach");
                List<List<Double>> cols = new ArrayList<>();
                for (FlightDataType t : ty) cols.add(b.get(t));
                for (int i = 0; i < cols.get(0).size(); i++) {
                    StringBuilder sb = new StringBuilder();
                    for (int k = 0; k < cols.size(); k++) { Double v = cols.get(k) == null ? null : cols.get(k).get(i); sb.append(k > 0 ? "," : "").append(v == null || v.isNaN() ? "" : String.format(Locale.US, "%.4f", v)); }
                    pw.println(sb);
                }
            }
            csv = null;
        }
    }
    static File csv;

    static void report(String title, FlightConfiguration cfg) {
        FlightConditions fc = new FlightConditions(cfg);
        fc.setMach(0.3); fc.setAOA(0);
        Coordinate cp = new BarrowmanCalculator().getCP(cfg, fc, new WarningSet());
        RigidBody l = MassCalculator.calculateLaunch(cfg), b = MassCalculator.calculateBurnout(cfg);
        System.out.printf(Locale.US, "%s: L=%.0f mm  massa=%.0f g (vazio %.0f g)  CG=%.0f mm  CP=%.0f mm  estab=%.2f cal (queima %.2f cal)%n",
            title, cfg.getLength() * 1000, l.getMass() * 1000, b.getMass() * 1000, l.getCM().x * 1000, cp.x * 1000, (cp.x - l.getCM().x) / (2 * R), (cp.x - b.getCM().x) / (2 * R));
    }
}
