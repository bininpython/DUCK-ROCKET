import java.io.*;
import java.util.*;
import net.sf.openrocket.startup.*;
import net.sf.openrocket.plugin.PluginModule;
import net.sf.openrocket.document.*;
import net.sf.openrocket.rocketcomponent.*;
import net.sf.openrocket.rocketcomponent.position.AxialMethod;
import net.sf.openrocket.material.Material;
import net.sf.openrocket.motor.*;
import net.sf.openrocket.file.motor.GeneralMotorLoader;
import net.sf.openrocket.file.openrocket.OpenRocketSaver;
import net.sf.openrocket.file.GeneralRocketLoader;
import net.sf.openrocket.aerodynamics.*;
import net.sf.openrocket.masscalc.*;
import net.sf.openrocket.logging.*;
import net.sf.openrocket.simulation.*;
import net.sf.openrocket.util.Coordinate;
import net.sf.openrocket.util.Color;

public class GerarOrk {
    // ---- parametros principais (metros) ----
    static double R = 0.025;          // raio externo do corpo (OD 50 mm)
    static double WALL = 0.0016;      // parede PLA
    static double CPL_R = 0.0232;     // raio externo dos acopladores (OD 46.4)
    static double MMT_R = 0.0145;     // raio externo do tubo porta-motor (OD 29)
    static double MMT_W = 0.0016;     // parede porta-motor (ID 25.8 = papelao 25 + folga/aluminio)
    static Material PLA = Material.newMaterial(Material.Type.BULK, "PLA (impresso)", 1240, true);
    static Material PAPEL = Material.newMaterial(Material.Type.BULK, "Papelao", 680, true);

    static ThrustCurveMotor loadMotor(String path) throws Exception {
        GeneralMotorLoader l = new GeneralMotorLoader();
        try (InputStream in = new FileInputStream(path)) {
            List<ThrustCurveMotor.Builder> b = l.load(in, new File(path).getName());
            return b.get(0).build();
        }
    }

    static CenteringRing ring(String name, double inner, double outer, double len, AxialMethod m, double off) {
        CenteringRing c = new CenteringRing();
        c.setName(name);
        c.setOuterRadiusAutomatic(false);
        c.setInnerRadiusAutomatic(false);
        c.setOuterRadius(outer); c.setInnerRadius(inner); c.setLength(len);
        c.setMaterial(PLA); c.setAxialMethod(m); c.setAxialOffset(off);
        return c;
    }

    public static void main(String[] a) throws Exception {
        GuiModule gm = new GuiModule();
        com.google.inject.Injector inj = com.google.inject.Guice.createInjector(gm, new PluginModule());
        Application.setInjector(inj);
        gm.startLoader();

        String dir = a[0];
        ThrustCurveMotor mBoost = loadMotor(dir + "/motores/KNSU_25x160_Booster_E28.eng");
        ThrustCurveMotor mSust = loadMotor(dir + "/motores/KNSU_25x110_Sustentador_E21.eng");

        OpenRocketDocument doc = OpenRocketDocumentFactory.createNewRocket();
        Rocket rocket = doc.getRocket();
        rocket.setName("Foguete 2 Estagios KNSU - PLA (Bambu A1 mini)");
        rocket.setDesigner("Projeto parametrico - impressao 3D PLA");
        rocket.setRevision("v1.0");
        AxialStage sust = (AxialStage) rocket.getChild(0);
        sust.setName("Estagio 2 - Sustentador");

        // ================= SUSTENTADOR =================
        NoseCone nose = new NoseCone();
        nose.setName("P01 Coifa ogival");
        nose.setShapeType(Transition.Shape.OGIVE);
        nose.setShapeParameter(1.0);
        nose.setLength(0.130);
        nose.setAftRadiusAutomatic(false);
        nose.setAftRadius(R);
        nose.setThickness(WALL);
        nose.setAftShoulderRadius(CPL_R);
        nose.setAftShoulderLength(0.030);
        nose.setAftShoulderThickness(WALL);
        nose.setAftShoulderCapped(true);
        nose.setMaterial(PLA);
        nose.setColor(new Color(230, 60, 40));
        sust.addChild(nose);
        MassComponent nw = new MassComponent();
        nw.setName("Lastro na coifa (porcas/chumbo + epoxi)");
        nw.setComponentMass(0.020);
        nw.setLength(0.015);
        nw.setAxialMethod(AxialMethod.TOP); nw.setAxialOffset(0.075);
        nose.addChild(nw);

        BodyTube up = new BodyTube();
        up.setName("P02 Tubo superior (baia do paraquedas)");
        up.setOuterRadiusAutomatic(false);
        up.setOuterRadius(R); up.setThickness(WALL); up.setLength(0.170);
        up.setMaterial(PLA);
        up.setColor(new Color(240, 240, 240));
        sust.addChild(up);

        Parachute chute = new Parachute();
        chute.setName("Paraquedas 50 cm");
        chute.setDiameter(0.50);
        chute.setLineCount(6);
        chute.setLineLength(0.50);
        chute.setCD(0.8);
        chute.setOverrideMass(0.022); chute.setMassOverridden(true);
        chute.setAxialMethod(AxialMethod.TOP); chute.setAxialOffset(0.035);
        chute.setLength(0.05);
        chute.getDeploymentConfigurations().getDefault().setDeployEvent(DeploymentConfiguration.DeployEvent.APOGEE);
        up.addChild(chute);

        ShockCord cord = new ShockCord();
        cord.setName("Cordao de choque (kevlar/nylon 1,5 m)");
        cord.setCordLength(1.5);
        cord.setOverrideMass(0.010); cord.setMassOverridden(true);
        cord.setAxialMethod(AxialMethod.TOP); cord.setAxialOffset(0.090);
        cord.setLength(0.03);
        up.addChild(cord);

        // Baia de eletronica: anel externo de 10 mm + acoplador de 60 mm
        BodyTube band = new BodyTube();
        band.setName("P03 Baia eletronica (anel externo)");
        band.setOuterRadiusAutomatic(false);
        band.setOuterRadius(R); band.setThickness(WALL); band.setLength(0.010);
        band.setMaterial(PLA);
        band.setColor(new Color(30, 30, 30));
        sust.addChild(band);

        TubeCoupler avb = new TubeCoupler();
        avb.setName("P03 Baia eletronica (acoplador 60 mm)");
        avb.setOuterRadiusAutomatic(false);
        avb.setOuterRadius(CPL_R); avb.setThickness(WALL); avb.setLength(0.060);
        avb.setMaterial(PLA);
        avb.setAxialMethod(AxialMethod.MIDDLE); avb.setAxialOffset(0);
        band.addChild(avb);

        Bulkhead bh1 = new Bulkhead();
        bh1.setName("P04 Tampa superior da baia (com olhal)");
        bh1.setOuterRadiusAutomatic(false); bh1.setOuterRadius(CPL_R - WALL);
        bh1.setLength(0.004); bh1.setMaterial(PLA);
        bh1.setAxialMethod(AxialMethod.TOP); bh1.setAxialOffset(0);
        avb.addChild(bh1);
        Bulkhead bh2 = new Bulkhead();
        bh2.setName("P04 Tampa inferior da baia");
        bh2.setOuterRadiusAutomatic(false); bh2.setOuterRadius(CPL_R - WALL);
        bh2.setLength(0.004); bh2.setMaterial(PLA);
        bh2.setAxialMethod(AxialMethod.BOTTOM); bh2.setAxialOffset(0);
        avb.addChild(bh2);

        MassComponent elec = new MassComponent();
        elec.setName("Eletronica (altimetro/timer + bateria + fiacao)");
        elec.setMassComponentType(MassComponent.MassComponentType.FLIGHTCOMPUTER);
        elec.setComponentMass(0.035);
        elec.setLength(0.045);
        elec.setRadialPosition(0);
        elec.setAxialMethod(AxialMethod.MIDDLE); elec.setAxialOffset(0);
        avb.addChild(elec);

        MassComponent hw = new MassComponent();
        hw.setName("Olhal M4 + porcas + barras M3");
        hw.setMassComponentType(MassComponent.MassComponentType.RECOVERYHARDWARE);
        hw.setComponentMass(0.015);
        hw.setLength(0.01);
        hw.setAxialMethod(AxialMethod.TOP); hw.setAxialOffset(0);
        avb.addChild(hw);

        BodyTube finS = new BodyTube();
        finS.setName("P05 Fin can sustentador (motor + aletas + cavidade do interestagio)");
        finS.setOuterRadiusAutomatic(false);
        finS.setOuterRadius(R); finS.setThickness(WALL); finS.setLength(0.175);
        finS.setMaterial(PLA);
        finS.setColor(new Color(240, 240, 240));
        sust.addChild(finS);

        InnerTube mmS = new InnerTube();
        mmS.setName("Porta-motor sustentador (ID 25,8 - papelao 25 mm + aluminio)");
        mmS.setOuterRadius(MMT_R); mmS.setThickness(MMT_W); mmS.setLength(0.115);
        mmS.setMaterial(PLA);
        mmS.setAxialMethod(AxialMethod.TOP); mmS.setAxialOffset(0.025);
        mmS.setMotorMount(true);
        finS.addChild(mmS);
        CenteringRing stopS = ring("Anel batente do motor (ID 18)", 0.009, MMT_R - MMT_W, 0.004, AxialMethod.TOP, 0);
        mmS.addChild(stopS);
        finS.addChild(ring("Anel centralizador dianteiro", MMT_R, R - WALL, 0.004, AxialMethod.TOP, 0.025));
        finS.addChild(ring("Anel centralizador traseiro (retentor M3)", MMT_R, R - WALL, 0.005, AxialMethod.TOP, 0.135));

        TrapezoidFinSet fS = new TrapezoidFinSet();
        fS.setName("Aletas sustentador (3x)");
        fS.setFinCount(3);
        fS.setRootChord(0.090); fS.setTipChord(0.040); fS.setHeight(0.055); fS.setSweep(0.050);
        fS.setThickness(0.003);
        fS.setCrossSection(FinSet.CrossSection.ROUNDED);
        fS.setMaterial(PLA);
        fS.setAxialMethod(AxialMethod.BOTTOM); fS.setAxialOffset(0);
        fS.setColor(new Color(230, 60, 40));
        finS.addChild(fS);

        LaunchLug lugS = new LaunchLug();
        lugS.setName("Guia de lancamento (vareta 8 mm)");
        lugS.setOuterRadius(0.0055); lugS.setThickness(0.0012); lugS.setLength(0.030);
        lugS.setAngleOffset(Math.toRadians(60));
        lugS.setMaterial(PLA);
        lugS.setAxialMethod(AxialMethod.BOTTOM); lugS.setAxialOffset(0.0);
        finS.addChild(lugS);

        // ================= BOOSTER =================
        AxialStage boost = new AxialStage();
        boost.setName("Estagio 1 - Booster");
        rocket.addChild(boost);

        BodyTube bt = new BodyTube();
        bt.setName("P06 Booster (corpo + interestagio + aletas + motor)");
        bt.setOuterRadiusAutomatic(false);
        bt.setOuterRadius(R); bt.setThickness(WALL); bt.setLength(0.140);
        bt.setMaterial(PLA);
        bt.setColor(new Color(240, 240, 240));
        boost.addChild(bt);

        TubeCoupler inter = new TubeCoupler();
        inter.setName("Interestagio (encaixe 30 mm na cavidade do sustentador)");
        inter.setOuterRadiusAutomatic(false);
        inter.setOuterRadius(CPL_R - 0.0002); inter.setThickness(WALL); inter.setLength(0.040);
        inter.setMaterial(PLA);
        inter.setAxialMethod(AxialMethod.TOP); inter.setAxialOffset(-0.030);
        bt.addChild(inter);

        InnerTube mmB = new InnerTube();
        mmB.setName("Porta-motor booster (ID 25,8 - papelao 25 mm + aluminio)");
        mmB.setOuterRadius(MMT_R); mmB.setThickness(MMT_W); mmB.setLength(0.165);
        mmB.setMaterial(PLA);
        mmB.setAxialMethod(AxialMethod.BOTTOM); mmB.setAxialOffset(0);
        mmB.setMotorMount(true);
        bt.addChild(mmB);
        mmB.addChild(ring("Anel batente do motor (ID 18, passa gases p/ ignicao)", 0.009, MMT_R - MMT_W, 0.004, AxialMethod.TOP, 0));
        bt.addChild(ring("Anel centralizador dianteiro", MMT_R, R - WALL, 0.004, AxialMethod.TOP, 0));
        bt.addChild(ring("Anel centralizador traseiro (retentor M3)", MMT_R, R - WALL, 0.005, AxialMethod.BOTTOM, 0));

        TrapezoidFinSet fB = new TrapezoidFinSet();
        fB.setName("Aletas booster (3x)");
        fB.setFinCount(3);
        fB.setRootChord(0.100); fB.setTipChord(0.050); fB.setHeight(0.060); fB.setSweep(0.050);
        fB.setThickness(0.003);
        fB.setCrossSection(FinSet.CrossSection.ROUNDED);
        fB.setMaterial(PLA);
        fB.setAxialMethod(AxialMethod.BOTTOM); fB.setAxialOffset(0);
        fB.setColor(new Color(30, 30, 30));
        bt.addChild(fB);

        LaunchLug lugB = new LaunchLug();
        lugB.setName("Guia de lancamento (vareta 8 mm)");
        lugB.setOuterRadius(0.0055); lugB.setThickness(0.0012); lugB.setLength(0.030);
        lugB.setAngleOffset(Math.toRadians(60));
        lugB.setMaterial(PLA);
        lugB.setAxialMethod(AxialMethod.BOTTOM); lugB.setAxialOffset(0.0);
        bt.addChild(lugB);

        // ============ Configuracao de voo ============
        FlightConfigurationId fcid = new FlightConfigurationId();
        rocket.createFlightConfiguration(fcid);
        rocket.setSelectedConfiguration(fcid);
        rocket.getFlightConfiguration(fcid).setName("KNSU E28 + E21 (estimado)");

        MotorConfiguration mcB = new MotorConfiguration(mmB, fcid);
        mcB.setMotor(mBoost);
        mcB.setEjectionDelay(Motor.PLUGGED_DELAY);
        mcB.setIgnitionEvent(IgnitionEvent.LAUNCH);
        mmB.setMotorConfig(mcB, fcid);

        MotorConfiguration mcS = new MotorConfiguration(mmS, fcid);
        mcS.setMotor(mSust);
        mcS.setEjectionDelay(Motor.PLUGGED_DELAY);
        mcS.setIgnitionEvent(IgnitionEvent.BURNOUT);
        mcS.setIgnitionDelay(0.0);
        mmS.setMotorConfig(mcS, fcid);

        boost.getSeparationConfigurations().getDefault().setSeparationEvent(StageSeparationConfiguration.SeparationEvent.UPPER_IGNITION);
        boost.getSeparationConfigurations().getDefault().setSeparationDelay(0);

        rocket.enableEvents();
        rocket.update();
        // massas reais das pecas impressas (volume dos STL x 1,24 g/cm3)
        calibrate(finS, fS, 0.1420);
        calibrate(bt, fB, 0.1499);
        nose.setOverrideMass(0.0479); nose.setMassOverridden(true);   // coifa + tampa P01B
        rocket.update();

        // ============ Estabilidade ============
        FlightConfiguration cfg = rocket.getFlightConfiguration(fcid);
        report("Foguete completo (2 estagios)", cfg);
        FlightConfiguration only = cfg.clone();
        only.setOnlyStage(0);
        report("Apenas sustentador (apos separacao)", only);

        // ============ Simulacoes ============
        String[] names = {"Sem vento - vareta 2 m", "Vento 3 m/s", "Vento 5 m/s"};
        double[] wind = {0.0, 3.0, 5.0};
        for (int i = 0; i < names.length; i++) {
            Simulation sim = new Simulation(doc, rocket);
            sim.setName(names[i]);
            sim.setFlightConfigurationId(fcid);
            SimulationOptions o = sim.getOptions();
            o.setLaunchRodLength(2.0);
            o.setLaunchRodAngle(Math.toRadians(5));
            o.setWindSpeedAverage(wind[i]);
            o.setWindSpeedDeviation(wind[i] * 0.2);
            o.setLaunchAltitude(0);
            doc.addSimulation(sim);
            sim.simulate();
            FlightData d = sim.getSimulatedData();
            System.out.printf(Locale.US, "SIM [%s]: apogeu=%.1f m  vmax=%.1f m/s  saida vareta=%.1f m/s  t_apogeu=%.2f s  v_impacto=%.2f m/s  v_abertura=%.1f m/s%n",
                names[i], d.getMaxAltitude(), d.getMaxVelocity(), d.getLaunchRodVelocity(), d.getTimeToApogee(), d.getGroundHitVelocity(), d.getDeploymentVelocity());
            for (int b = 0; b < d.getBranchCount(); b++) {
                FlightDataBranch br = d.getBranch(b);
                List<Double> alt = br.get(FlightDataType.TYPE_ALTITUDE);
                List<Double> t = br.get(FlightDataType.TYPE_TIME);
                double mx = 0; for (double v : alt) mx = Math.max(mx, v);
                System.out.printf(Locale.US, "   ramo %d '%s': alt max %.1f m, duracao %.1f s%n", b, br.getBranchName(), mx, t.get(t.size()-1));
            }
            WarningSet ws = sim.getSimulatedWarnings();
            for (Warning w : ws) System.out.println("   aviso: " + w);
        }

        // ============ Salvar ============
        File out = new File(dir + "/Foguete_2_Estagios_KNSU.ork");
        StorageOptions so = new StorageOptions();
        so.setSaveSimulationData(true);
        try (OutputStream os = new FileOutputStream(out)) {
            new OpenRocketSaver().save(os, doc, so, new WarningSet(), new ErrorSet());
        }
        System.out.println("Salvo: " + out + " (" + out.length() + " bytes)");

        // ============ Re-carregar para validar ============
        GeneralRocketLoader ld = new GeneralRocketLoader(out);
        OpenRocketDocument d2 = ld.load();
        System.out.println("Recarregado OK: " + d2.getRocket().getName() + " estagios=" + d2.getRocket().getStageCount()
            + " sims=" + d2.getSimulations().size() + " avisos=" + ld.getWarnings());
        System.exit(0);
    }

    static double asmMass(RocketComponent c) {
        double m = c.getMass();
        if (c instanceof MotorMount) {} 
        for (RocketComponent ch : c.getChildren()) m += asmMass(ch);
        return m;
    }
    static void calibrate(RocketComponent asm, FinSet fins, double target) {
        double cur = asmMass(asm);
        double fm = fins.getMass();
        fins.setOverrideMass(fm + (target - cur));
        fins.setMassOverridden(true);
        System.out.printf(Locale.US, "calibrado %s: OR %.1f g -> STL %.1f g%n", asm.getName(), cur*1000, target*1000);
    }

    static void report(String title, FlightConfiguration cfg) {
        FlightConditions fc = new FlightConditions(cfg);
        fc.setMach(0.3); fc.setAOA(0);
        BarrowmanCalculator bc = new BarrowmanCalculator();
        Coordinate cp = bc.getCP(cfg, fc, new WarningSet());
        RigidBody launch = MassCalculator.calculateLaunch(cfg);
        RigidBody burn = MassCalculator.calculateBurnout(cfg);
        double cal = 2 * R;
        System.out.printf(Locale.US, "%s: comprimento=%.0f mm  massa decolagem=%.1f g  massa vazia=%.1f g  CG=%.1f mm  CP=%.1f mm  estabilidade=%.2f cal (vazio %.2f cal)%n",
            title, cfg.getLength() * 1000, launch.getMass() * 1000, burn.getMass() * 1000, launch.getCM().x * 1000, cp.x * 1000,
            (cp.x - launch.getCM().x) / cal, (cp.x - burn.getCM().x) / cal);
    }
}
