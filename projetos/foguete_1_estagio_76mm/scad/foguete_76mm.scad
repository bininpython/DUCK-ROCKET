// =====================================================================
//  FOGUETE 1 ESTAGIO 76 mm  -  ~1,20 m  -  PLA/PETG  -  Bambu A1 mini
//  Modelo parametrico (OpenSCAD 2021+). Gere cada peca com:
//    openscad -D 'part="F10"' -o F10.stl foguete_76mm.scad
//  Medidas em mm. Todas as pecas cabem em 180x180x180 e imprimem SEM SUPORTE.
//  Coordenadas da vista montada: z = 0 na traseira, ponta da coifa em z = 1200.
// =====================================================================
part = "ALL";   // F01..F15, ALL (foguete montado), CORTE (foguete em corte)
$fn = 120;

// ---------------- corpo ----------------
OD     = 76.0;            // diametro externo
WALL   = 2.0;             // parede (5 perimetros de 0,4)
ID     = OD - 2*WALL;     // 72
CPL_OD = 71.6;            // luvas / ombro / baia (folga 0,4)
CPL_ID = CPL_OD - 2*WALL; // 67.6
SEG    = 150;             // altura de cada segmento de tubo
SPG    = 25;              // encaixe (espiga) no topo dos segmentos

// ---------------- coifa Von Karman (Haack C=0) ----------------
NOSE_L  = 280;            // 3,7 calibres
NOSE_SH = 50;             // ombro
NOSE_CUT= 165;            // divisao das 2 pecas (medido da ponta)
TIP_SOLID = 18;

// ---------------- motor 38 mm ----------------
MOTOR_OD = 38.0;          // tubo/carcaca do motor (MEÇA E AJUSTE)
MOTOR_L  = 250;
MOTOR_USE = 250;         // comprimento do motor que voce vai usar (ex.: 191 p/ AeroTech H178DM) -> alonga a F14
MMT_ID   = MOTOR_OD + 0.8;   // 38.8 (aluminio + folga)
MMT_OD   = MMT_ID + 4;       // 42.8
MMT_L    = 266;              // motor 250 + espacador 6,5 + anel batente
STOP_ID  = 26;               // furo do anel batente
RET_ID   = 30;               // furo do retentor (> saida do bocal)
AFT_RING = 8;                // anel traseiro macico (recebe parafusos do retentor)

// ---------------- aletas (4, finas, enfiadas pela parede) ----------------
FIN_N=4; FIN_ROOT=140; FIN_TIP=55; FIN_SPAN=70; FIN_SWEEP=75; FIN_T=2.5;
FIN_TE=8;                 // bordo de fuga da raiz a 8 mm da traseira
TAB_Z0=14; TAB_Z1=118;    // lingueta (vai ate o porta-motor)
SLOT_W = FIN_T + 0.3;

// ---------------- baia eletronica ----------------
AVB_L=160; AVB_BAND=20;
BH_PLUG=8; BH_FL=3;
ROD_X=25;                 // barras roscadas M4

// ---------------- guias de trilho (perfil 20x20 V-slot) ----------------
RG_ANG=45; RG_L=22; RG_STAND=6; RG_NECK=5.6; RG_NECK_H=2.4; RG_HEAD=9.6; RG_HEAD_H=2.0;

// =====================================================================
module tube(od, id, h) { difference(){ cylinder(d=od,h=h); translate([0,0,-1]) cylinder(d=id,h=h+2);} }
// anel "pendurado" na parede externa com face inferior a 45 graus
module cone_ring(r_in, r_out, z_top, flat=2) {
    dr = r_out - r_in;
    translate([0,0,z_top-flat-dr]) rotate_extrude() polygon([[r_out,0],[r_out,dr+flat],[r_in,dr+flat],[r_in,dr]]);
}
// anel que nasce do tubo interno e cresce para fora a 45 graus
module cone_ring_out(r_in, r_out, z_top, flat=2) {
    dr = r_out - r_in;
    translate([0,0,z_top-flat-dr]) rotate_extrude() polygon([[r_in,0],[r_in,dr+flat],[r_out,dr+flat],[r_out,dr]]);
}
// espiga de encaixe no topo de um segmento de altura h
module spigot(h) {
    translate([0,0,h]) tube(CPL_OD, CPL_ID, SPG);
    // degrau interno com chanfro 45 graus (sobrepoe parede e espiga)
    rotate_extrude() polygon([[ID/2+0.5,h-3],[ID/2+0.5,h+1],[CPL_ID/2,h+1],[CPL_ID/2,h-0.3]]);
}
// guia de trilho integrada (perfil extrudado na vertical -> sem suporte)
module rail_guide(z0) {
    rotate([0,0,RG_ANG]) translate([0,0,z0]) {
        r0 = OD/2 - 1.5;
        // base, pescoco e cabeca
        translate([r0,-6,0]) cube([RG_STAND+1.5, 12, RG_L]);
        translate([OD/2+RG_STAND-0.01,-RG_NECK/2,0]) cube([RG_NECK_H+0.01, RG_NECK, RG_L]);
        translate([OD/2+RG_STAND+RG_NECK_H,-RG_HEAD/2,0]) cube([RG_HEAD_H, RG_HEAD, RG_L]);
        // chanfro 45 graus por baixo (imprime sem suporte)
        hull(){
            translate([r0,-6,0]) cube([0.01,12,0.01]);
            translate([r0,-6,0]) cube([RG_STAND+RG_NECK_H+RG_HEAD_H+1.5,12,0.01]);
            translate([r0,-6,-(RG_STAND+RG_NECK_H+RG_HEAD_H)]) cube([1.5,12,0.01]);
        }
    }
}

// ---------------- coifa Von Karman ----------------
function vk_r(x) = let(th = acos(1 - 2*min(max(x,0),NOSE_L)/NOSE_L), t = th*PI/180)
                   (OD/2)/sqrt(PI) * sqrt(max(0, t - sin(2*th)/2));
// perfil (r, z) com z medido a partir da base da coifa (z = NOSE_L - x)
module nose_shell(x0, x1) {
    N = 70;
    outer = [for (i=[0:N]) let(x = x0 + (x1-x0)*i/N) [vk_r(x), NOSE_L - x]];
    xi0 = max(x0, TIP_SOLID);
    inner = [for (i=[0:N]) let(x = xi0 + (x1-xi0)*i/N) [max(0.01, vk_r(x) - WALL*1.1), NOSE_L - x]];
    rotate_extrude() difference(){
        polygon(concat([[0, NOSE_L - x0]], outer, [[0, NOSE_L - x1]]));
        polygon(concat([[0, NOSE_L - xi0]], inner, [[0, NOSE_L - x1 - 1]]));
    }
}
// F01 ponta da coifa (imprime em pe, ponta p/ cima)
module F01() {
    translate([0,0,-(NOSE_L-NOSE_CUT)]) nose_shell(0, NOSE_CUT);
}
// F02 base da coifa + ombro (imprime com o ombro na mesa)
module F02() {
    sp_r = vk_r(NOSE_CUT - 10) - WALL*1.1 - 0.25;  // espiga que entra na F01
    translate([0,0,NOSE_SH]) {
        nose_shell(NOSE_CUT, NOSE_L);
        translate([0,0,NOSE_L-NOSE_CUT-0.01]) tube(2*sp_r, 2*sp_r-2*WALL, 10);
        // anel de reforco na junta (dentro), face inferior a 45 graus
        cone_ring(sp_r-WALL, vk_r(NOSE_CUT+4)-WALL*1.1+0.4, NOSE_L-NOSE_CUT, 1);
    }
    tube(CPL_OD, CPL_ID, NOSE_SH);
    // degrau ombro -> corpo, 45 graus
    d = OD/2 - CPL_OD/2;
    translate([0,0,NOSE_SH-d]) rotate_extrude()
        polygon([[CPL_ID/2,0],[CPL_OD/2,0],[OD/2,d],[OD/2,d+0.6],[CPL_ID/2,d+0.6]]);
    // 2 furos p/ pinos de cisalhamento M2 (nylon) no ombro
    // (feitos na montagem com broca 1,6 mm: marcas)
}
// F03 tampa da coifa com furo para olhal M6 (cola dentro do ombro)
module F03() {
    difference(){
        union(){ cylinder(d=CPL_ID-0.3, h=6); cylinder(d=CPL_OD, h=2.5); }
        translate([0,0,-1]) cylinder(d=6.5,h=10);
        for (a=[0:120:240]) rotate([0,0,a+90]) translate([20,0,-1]) cylinder(d=5,h=10); // furos de alivio/enchimento de lastro
    }
}

// ---------------- segmentos de tubo ----------------
module F04() { tube(OD, ID, SEG); }                 // segmento liso
module F05() { tube(OD, ID, SEG); spigot(SEG); }    // segmento com encaixe

// ---------------- F06 baia eletronica ----------------
module F06() {
    d = OD/2 - CPL_OD/2;
    z0 = (AVB_L-AVB_BAND)/2;
    difference(){
        union(){
            tube(CPL_OD, CPL_ID, AVB_L);
            translate([0,0,z0-d]) rotate_extrude()
                polygon([[CPL_ID/2+0.01,0],[CPL_OD/2,0],[OD/2,d],[OD/2,d+AVB_BAND],[CPL_ID/2+0.01,d+AVB_BAND]]);
        }
        // 4 furos de pressao estatica 2,5 mm (barometro)
        for (a=[0:90:270]) rotate([0,0,a+22.5]) translate([0,0,z0+AVB_BAND/2]) rotate([0,90,0]) cylinder(d=2.5,h=OD);
        // furo da chave de arme (chave de parafuso / chave miniatura)
        rotate([0,0,-90+0]) translate([0,0,z0+AVB_BAND/2]) rotate([0,90,0]) cylinder(d=6.5,h=OD);
        // furos para parafusos M3 que prendem os tubos (3 em cima, 3 em baixo)
        for (a=[0:120:240]) for (z=[25, AVB_L-25]) rotate([0,0,a+60]) translate([0,0,z]) rotate([0,90,0]) cylinder(d=2.6,h=OD);
    }
}
// F07 tampa da baia (imprimir 2x): olhal M6, 2 barras M4, passa-fios
module F07() {
    difference(){
        union(){ cylinder(d=CPL_ID-0.3, h=BH_PLUG); cylinder(d=CPL_OD, h=BH_FL); }
        translate([0,0,-1]) cylinder(d=6.5,h=20);
        for (x=[-ROD_X,ROD_X]) translate([x,0,-1]) cylinder(d=4.5,h=20);
        for (y=[-16,16]) translate([0,y,-1]) cylinder(d=3.5,h=20);      // fios do ignitor de ejecao
    }
}
// F08 trene da eletronica (desliza nas barras M4)
SLED_L = AVB_L - 2*BH_PLUG - 4;
module F08() {
    difference(){
        union(){
            translate([-ROD_X,0,0]) cube([2*ROD_X, 3, SLED_L]);
            for (x=[-ROD_X,ROD_X]) translate([x,4.5,0]) cylinder(d=9,h=SLED_L);
        }
        for (x=[-ROD_X,ROD_X]) translate([x,4.5,-1]) cylinder(d=4.6,h=SLED_L+2);
        // grade de furos 3 mm (passo 10) para fixar placas
        for (x=[-15:10:15]) for (z=[10:10:SLED_L-10]) translate([x,-1,z]) rotate([-90,0,0]) cylinder(d=3,h=6,$fn=24);
        // rasgos para abracadeiras
        for (z=[20, SLED_L/2, SLED_L-20]) for (x=[-19.5,19.5]) translate([x-1.5,-1,z-2.5]) cube([3,6,5]);
    }
}

// ---------------- F09 secao do motor (segmento com topo do porta-motor) ----------------
MMT_TOP_L = MMT_L - SEG;    // 116: parte do porta-motor dentro da F09
module F09() {
    difference(){
        union(){
            tube(OD, ID, SEG); spigot(SEG);
            tube(MMT_OD, MMT_ID, MMT_TOP_L);
            cone_ring(MMT_OD/2-0.5, ID/2+0.5, MMT_TOP_L, 3);                // anel centralizador dianteiro
            cone_ring(STOP_ID/2, MMT_ID/2+0.5, MMT_TOP_L, 3);               // anel batente do motor
        }
        translate([0,0,MMT_TOP_L-1]) cylinder(d=STOP_ID, h=5);
        // passa-fio (ignitor eletronico opcional / respiro)
        rotate([0,0,180+45]) translate([28.5,0,-1]) cylinder(d=4,h=MMT_TOP_L+2);
    }
}

// ---------------- F10 fin can (porta-motor, rasgos das aletas, guia traseira) ----------------
module F10() {
    difference(){
        union(){
            tube(OD, ID, SEG); spigot(SEG);
            tube(MMT_OD, MMT_ID, SEG);
            tube(ID+0.4, MMT_OD-1, AFT_RING);                                // anel traseiro macico (na mesa)
            cone_ring(MMT_OD/2-0.5, ID/2+0.5, SEG-5, 3);                    // anel centralizador superior
            rail_guide(28);
        }
        // rasgos das aletas (atravessam a parede)
        for (i=[0:FIN_N-1]) rotate([0,0,i*360/FIN_N])
            translate([ID/2-0.6, -SLOT_W/2, TAB_Z0]) cube([WALL+1.2, SLOT_W, TAB_Z1-TAB_Z0]);
        // 3 furos guia 2,5 mm p/ parafusos M3 do retentor
        for (a=[15,135,255]) rotate([0,0,a]) translate([29,0,-1]) cylinder(d=2.5,h=AFT_RING+0.5);
        // passa-fio
        rotate([0,0,180+45]) translate([28.5,0,-1]) cylinder(d=4,h=SEG+2);
    }
}
// F11 aleta (imprimir 4x, deitada). x = eixo do foguete a partir do bordo de fuga da raiz
module F11() {
    linear_extrude(FIN_T) polygon([
        [0,0], [FIN_ROOT,0], [FIN_ROOT-FIN_SWEEP, FIN_SPAN], [FIN_ROOT-FIN_SWEEP-FIN_TIP, FIN_SPAN]]);
    // lingueta (vai ate o porta-motor)
    tab_h = OD/2 - MMT_OD/2 - 0.3;
    translate([TAB_Z0-FIN_TE+0.2, -tab_h, 0]) cube([TAB_Z1-TAB_Z0-0.4, tab_h+0.01, FIN_T]);
}
// F12 retentor do motor (3 parafusos M3 escareados)
module F12() {
    difference(){
        cylinder(d=70, h=4);
        translate([0,0,-1]) cylinder(d=RET_ID, h=6);
        for (a=[15,135,255]) rotate([0,0,a]) translate([29,0,0]) {
            translate([0,0,-1]) cylinder(d=3.4,h=6);
            translate([0,0,2.29]) cylinder(d1=3.4,d2=6.8,h=1.72);
        }
    }
}
// F13 segmento superior da secao de motor com a guia dianteira
module F13() { difference(){ union(){ tube(OD, ID, SEG); rail_guide(100); } translate([0,0,-1]) cylinder(d=ID, h=SEG+2); } }
// F14 espacador do motor (fica entre o motor e o anel batente)
module F14() {
    dr = MMT_ID/2 + 0.5 - STOP_ID/2;
    difference(){
        union(){
            cylinder(d=MMT_ID-0.5, h=6.5 + (MOTOR_L - MOTOR_USE));
            // topo conico encaixa no anel batente
            translate([0,0,6.5 + (MOTOR_L - MOTOR_USE)]) cylinder(r1=MMT_ID/2-0.25, r2=STOP_ID/2+0.3, h=MMT_ID/2-0.25-STOP_ID/2-0.3);
        }
        translate([0,0,-1]) cylinder(d=12, h=300);
        // espacador longo fica oco (parede 2 mm), com teto conico 45 graus
        ex = MOTOR_L - MOTOR_USE;
        if (ex > 3) {
            translate([0,0,-1]) cylinder(d=MMT_ID-4.5, h=ex+1);
            translate([0,0,ex]) cylinder(r1=(MMT_ID-4.5)/2, r2=6, h=(MMT_ID-4.5)/2-6);
        }
    }
}


// F15 gabarito de alinhamento das aletas (so para a colagem, nao voa).
// O foguete fica em pe com a traseira apoiada no fundo; cada aleta entra num rasgo e fica a 90 graus.
module F15() {
    FL=3; H=48;
    difference(){
        union(){
            tube(OD+12, 50, FL);                                  // fundo (apoio da traseira)
            tube(OD+12, OD+0.6, FL+FIN_TE-1);                     // anel (abaixo do bordo de fuga)
            for (i=[0:FIN_N-1]) rotate([0,0,i*360/FIN_N+45*0]) translate([OD/2,-6,0]) cube([47, 12, H]);
        }
        translate([0,0,FL]) cylinder(d=OD+0.6, h=H);
        for (i=[0:FIN_N-1]) rotate([0,0,i*360/FIN_N])
            translate([OD/2-1,-(FIN_T+0.3)/2,FL+FIN_TE-1]) cube([60, FIN_T+0.3, H]);
    }
}

// =====================================================================
//  Foguete montado (z = 0 na traseira)
// =====================================================================
// aleta F11 posicionada: x da peca -> eixo z, y -> raio, espessura -> tangencial
module fins_placed() {
    for (i=[0:FIN_N-1]) rotate([0,0,i*360/FIN_N])
        multmatrix([[0,1,0,OD/2],[0,0,1,-FIN_T/2],[1,0,0,FIN_TE],[0,0,0,1]]) F11();
}
module motor_dummy() { color([0.35,0.35,0.38]) cylinder(d=MOTOR_OD, h=MOTOR_L); }

module ROCKET(cut=false) {
    col_w = [0.95,0.95,0.95]; col_r=[0.85,0.12,0.10]; col_k=[0.12,0.12,0.14];
    color(col_k) F10();
    color(col_k) fins_placed();
    color(col_w) translate([0,0,150]) F09();
    color(col_w) translate([0,0,300]) F05();
    color(col_w) translate([0,0,450]) F13();
    color(col_k) translate([0,0,530]) F06();
    color(col_w) translate([0,0,620]) F05();
    color(col_w) translate([0,0,770]) F04();
    color(col_r) translate([0,0,NOSE_L+920-NOSE_L-NOSE_SH]) F02();
    color(col_r) translate([0,0,920+NOSE_L-NOSE_CUT]) F01();
    color(col_k) translate([0,0,-4]) F12();
    if (cut) {
        motor_dummy();
        color([0.8,0.6,0.2]) translate([0,0,MOTOR_L]) F14();
        color([0.6,0.6,0.6]) translate([0,0,530+BH_FL]) mirror([0,0,1]) translate([0,0,-BH_FL]) F07();
        color([0.6,0.6,0.6]) translate([0,0,530+AVB_L-BH_FL]) F07();
        color([0.1,0.5,0.2]) translate([0,-4.5,530+BH_PLUG+2]) F08();
        color([1,0.55,0]) translate([0,0,700]) cylinder(d=60,h=120);   // paraquedas dobrado
        color([0.8,0.8,0.8]) translate([0,0,930]) F03();
    }
}

if (part=="F01") F01();
else if (part=="F02") F02();
else if (part=="F03") F03();
else if (part=="F04") F04();
else if (part=="F05") F05();
else if (part=="F06") F06();
else if (part=="F07") F07();
else if (part=="F08") F08();
else if (part=="F09") F09();
else if (part=="F10") F10();
else if (part=="F11") F11();
else if (part=="F12") F12();
else if (part=="F13") F13();
else if (part=="F14") F14();
else if (part=="F15") F15();
else if (part=="ALL") ROCKET(false);
else if (part=="CORTE") difference(){ ROCKET(true); translate([0,-200,-50]) cube([200,400,1400]); }

// todas as pecas lado a lado (so para imagem)
module lbl_row() {}
if (part=="PECAS") {
    sp = 100;
    color([0.85,0.12,0.10]) { translate([0,0,0]) F01(); translate([sp,0,0]) F02(); }
    color([0.95,0.95,0.95]) { translate([2*sp,0,0]) F04(); translate([3*sp,0,0]) F05(); translate([4*sp,0,0]) F13(); translate([5*sp,0,0]) F09(); }
    color([0.15,0.15,0.17]) { translate([6*sp,0,0]) F10(); translate([7*sp,0,0]) F06(); }
    translate([0,-170,0]) {
        color([0.85,0.12,0.10]) F03();
        color([0.15,0.15,0.17]) { translate([sp,0,0]) F07(); translate([2*sp-60,-40,0]) F11(); translate([4*sp-20,0,0]) F12(); translate([5*sp-30,0,0]) F14(); translate([6*sp,0,0]) F15(); }
        color([0.1,0.5,0.2]) translate([7*sp,0,0]) rotate([90,0,0]) translate([0,0,-4.5]) F08();
    }
}
