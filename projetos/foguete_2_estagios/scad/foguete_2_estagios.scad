// =====================================================================
//  FOGUETE 2 ESTAGIOS - KNSU - PLA - Bambu Lab A1 mini (180x180x180)
//  Modelo parametrico. Gere cada peca com:
//    openscad -D 'part="P05"' -o P05.stl foguete_2_estagios.scad
//  Todas as medidas em mm. Todas as pecas imprimem SEM SUPORTE.
// =====================================================================

part = "ALL";            // P01, P01B, P02, P03, P04, P05, P06, P07, ALL (vista montada)
$fn = 128;

// ---------------- Parametros principais ----------------
OD      = 50.0;          // diametro externo do corpo
WALL    = 1.6;           // parede dos tubos (4 perimetros de 0,4)
ID      = OD - 2*WALL;   // 46.8
CPL_OD  = 46.4;          // acopladores / ombro da coifa (folga 0,4 mm)
INT_OD  = 46.0;          // ombro do interestagio (folga 0,8 mm -> separa livre)
CPL_ID  = CPL_OD - 2*WALL;

// Tubo de papelao do motor (MEÇA O SEU TUBO E AJUSTE AQUI!)
MOTOR_OD   = 25.0;       // diametro externo do tubo de papelao
FOIL       = 0.2;        // espessura total do papel aluminio enrolado (~ 3 a 5 voltas)
CLEAR      = 0.6;        // folga diametral de impressao
MMT_ID     = MOTOR_OD + FOIL + CLEAR;   // 25.8
MMT_OD     = MMT_ID + 2*WALL;           // 29.0
STOP_ID    = 18.0;       // furo do anel batente (passa gases / ignicao)
RET_ID     = 20.0;       // furo do retentor traseiro (> saida do bocal!)

// Coifa
NOSE_L     = 130;
NOSE_SH    = 30;

// Sustentador
UP_L       = 170;        // tubo superior (baia de paraquedas)
AVB_L      = 60;         // acoplador da baia eletronica
AVB_BAND   = 10;
FS_L       = 175;        // fin can do sustentador
FS_TOPFREE = 25;         // espaco no topo para a baia eletronica
FS_MMT_L   = 115;        // porta-motor (motor 110 + anel batente 4 + 1 folga)
FS_CAV     = FS_L - FS_TOPFREE - FS_MMT_L; // 35 mm cavidade do interestagio
FS_ROOT=90; FS_TIP=40; FS_SPAN=55; FS_SWEEP=50; FIN_T=3;

// Booster
B_L        = 140;
B_SH       = 24;         // ombro do interestagio: entra 24 mm na cavidade de 35 (o cone do anel traseiro da P05 comeca a 24,4 mm)
B_MMT_L    = 165;        // motor 160 + batente 4 + 1
B_ROOT=100; B_TIP=50; B_SPAN=60; B_SWEEP=50;

LUG_ID = 8.5; LUG_OD = 11.0; LUG_L = 30; LUG_ANG = 60;

// ---------------- Primitivas ----------------
module tube(od, id, h) { difference(){ cylinder(d=od,h=h); translate([0,0,-1]) cylinder(d=id,h=h+2);} }

// anel com face inferior conica 45 graus (imprime sem suporte)
// z0 = base do cone; o anel fica totalmente "pendurado" na parede externa (r_out)
module cone_ring(r_in, r_out, z_top, flat=2) {
    dr = r_out - r_in;
    translate([0,0,z_top-flat-dr])
    rotate_extrude() polygon([[r_out,0],[r_out,dr+flat],[r_in,dr+flat],[r_in,dr]]);
}
// anel que cresce do tubo interno para fora (cone invertido)
module cone_ring_out(r_in, r_out, z_top, flat=2) {
    dr = r_out - r_in;
    translate([0,0,z_top-flat-dr])
    rotate_extrude() polygon([[r_in,0],[r_in,dr+flat],[r_out,dr+flat],[r_out,dr]]);
}

// aleta trapezoidal: z=0 no bordo de fuga (traseira), cresce para cima
module fin(root, tip, span, sweep, t) {
    translate([OD/2-1,0,0]) rotate([90,0,0]) translate([0,0,-t/2])
        linear_extrude(t) polygon([[0,0],[0,root],[span+1, root-sweep],[span+1, max(0,root-sweep-tip)]]);
    // filete de raiz (reforco) nos dois lados da aleta
    for (s=[-1,1]) translate([OD/2-0.8,0,0])
        linear_extrude(root-4) polygon([[0, s*t/2],[0, s*(t/2+2.5)],[2.8, s*t/2]]);
}
module fins(n, root, tip, span, sweep, t) { for (i=[0:n-1]) rotate([0,0,i*360/n]) fin(root,tip,span,sweep,t); }

module lug(z0) {
    rotate([0,0,LUG_ANG]) translate([OD/2+LUG_OD/2-0.8,0,z0]) difference(){
        union(){ cylinder(d=LUG_OD,h=LUG_L);
                 translate([-LUG_OD/2,-2,0]) cube([LUG_OD/2,4,LUG_L]); }
        translate([0,0,-1]) cylinder(d=LUG_ID,h=LUG_L+2);
    }
}

// ---------------- P01 Coifa ogival tangente (imprime em pe, ponta p/ cima) ----------------
function ogive_r(x, L, R) = let(rho=(R*R+L*L)/(2*R)) sqrt(rho*rho-(L-x)*(L-x)) + R - rho; // x da ponta
module P01() {
    R = OD/2; N=80;
    outer = [for (i=[0:N]) let(x=NOSE_L*i/N) [ogive_r(x,NOSE_L,R), NOSE_L - x]];   // da ponta p/ base
    TIP_SOLID = 14;   // ultimos 14 mm macicos (ponta resistente)
    inner = [for (i=[0:N]) let(x=TIP_SOLID + (NOSE_L-TIP_SOLID)*i/N)
                [max(0.01, ogive_r(x,NOSE_L,R)-WALL*1.2), NOSE_L - x]];
    translate([0,0,NOSE_SH]) rotate_extrude() difference(){
        polygon(concat(outer, [[0,0]]));
        polygon(concat([[0,NOSE_L-TIP_SOLID]], inner, [[inner[N][0],-1],[0,-1]]));
    }
    // degrau ombro->corpo com chanfro 45 graus (sem suporte)
    translate([0,0,NOSE_SH-(R-CPL_OD/2)]) rotate_extrude()
        polygon([[CPL_OD/2-WALL,0],[CPL_OD/2,0],[R,R-CPL_OD/2],[R,R-CPL_OD/2+0.6],[CPL_OD/2-WALL,R-CPL_OD/2+0.6]]);
    tube(CPL_OD, CPL_ID, NOSE_SH);
}
// P01B tampa da coifa com olhal (cola dentro do ombro depois de colocar o lastro)
module P01B() {
    difference(){
        union(){ cylinder(d=CPL_ID-0.3, h=4); cylinder(d=CPL_OD, h=1.2); }
        translate([0,0,-1]) for (x=[-7,7]) translate([x,0,0]) cylinder(d=4,h=10);
    }
    // olhal em arco
    translate([0,0,4]) rotate([90,0,0]) difference(){
        translate([0,0,-3]) cylinder(r=9,h=6);
        translate([0,0,-4]) cylinder(r=5,h=8);
        translate([-20,-20,-5]) cube([40,20,10]);
    }
}

// ---------------- P02 Tubo superior ----------------
module P02() { tube(OD, ID, UP_L); }

// ---------------- P03 Baia eletronica (acoplador + anel) ----------------
module P03() {
    difference(){
        union(){
            tube(CPL_OD, CPL_ID, AVB_L);
            translate([0,0,(AVB_L-AVB_BAND)/2]) tube(OD, CPL_ID, AVB_BAND);
        }
        // 3 furos de pressao estatica (altimetro barometrico) de 2 mm no anel
        for (a=[0,120,240]) rotate([0,0,a+30]) translate([0,0,AVB_L/2]) rotate([0,90,0]) cylinder(d=2,h=OD);
        // furo para chave de arme (remover se nao usar)
        rotate([0,0,90]) translate([0,0,AVB_L/2]) rotate([0,90,0]) cylinder(d=4,h=OD);
    }
}
// ---------------- P04 Tampa da baia (imprimir 2x) ----------------
module P04() {
    difference(){
        union(){ cylinder(d=CPL_ID-0.3, h=4); cylinder(d=CPL_OD, h=1.6); }
        translate([0,0,-1]) cylinder(d=4.5,h=10);                       // olhal M4
        for (x=[-15,15]) translate([x,0,-1]) cylinder(d=3.4,h=10);      // barras roscadas M3
        translate([0,15,-1]) cylinder(d=3,h=10);                        // passa-fio
    }
}

// ---------------- P05 Fin can do sustentador (imprime base/traseira para baixo) ----------------
module P05() {
    zm0 = FS_CAV;                 // base do porta-motor
    zm1 = FS_CAV + FS_MMT_L;      // topo do porta-motor
    difference(){
        union(){
            tube(OD, ID, FS_L);
            translate([0,0,zm0]) tube(MMT_OD, MMT_ID, FS_MMT_L);
            // anel traseiro (retentor) - cone 45 a partir da parede
            cone_ring(MMT_ID/2, ID/2+0.5, zm0+5, 5);
            // anel dianteiro
            cone_ring(MMT_OD/2-0.5, ID/2+0.5, zm1, 3);
            // anel batente do motor (dentro do porta-motor, no topo)
            cone_ring(STOP_ID/2, MMT_ID/2+0.5, zm1, 3);
            fins(3, FS_ROOT, FS_TIP, FS_SPAN, FS_SWEEP, FIN_T);
            lug(0);
        }
        // furo central garantido
        translate([0,0,-1]) cylinder(d=STOP_ID, h=FS_L+2);
        // 2 furos p/ parafuso M3 auto-atarraxante do retentor (broca 2.5)
        for (a=[90,270]) rotate([0,0,a]) translate([19,0,zm0-20]) cylinder(d=2.5,h=30);
        // passa-fio (ignicao eletronica opcional) nos dois aneis
        rotate([0,0,180+60]) translate([20,0,zm0-20]) cylinder(d=3,h=FS_MMT_L+40);
    }
}

// ---------------- P06 Booster com interestagio (imprime traseira para baixo) ----------------
module P06() {
    difference(){
        union(){
            tube(OD, ID, B_L);
            // transicao solida corpo->ombro (10 mm)
            translate([0,0,B_L-10]) tube(ID+0.4, INT_OD-2*WALL, 10);
            cone_ring(INT_OD/2-WALL, ID/2+0.2, B_L-10+0.01, 0.01);
            // ombro do interestagio
            translate([0,0,B_L]) tube(INT_OD, INT_OD-2*WALL, B_SH);
            // porta-motor
            tube(MMT_OD, MMT_ID, B_MMT_L);
            // anel traseiro (no bed, macico)
            tube(ID+0.4, MMT_OD-1, 5);
            // anel dianteiro: cresce do porta-motor para fora ate o ombro
            cone_ring_out(MMT_OD/2-0.5, INT_OD/2-WALL+0.5, B_L+4, 3);
            // anel batente no topo do porta-motor
            cone_ring(STOP_ID/2, MMT_ID/2+0.5, B_MMT_L, 3);
            fins(3, B_ROOT, B_TIP, B_SPAN, B_SWEEP, FIN_T);
            lug(0);
        }
        translate([0,0,-1]) cylinder(d=STOP_ID, h=B_L+B_SH+2);
        for (a=[90,270]) rotate([0,0,a]) translate([19,0,-1]) cylinder(d=2.5,h=12);
        // ranhura p/ fio de ignicao no ombro (opcional)
        rotate([0,0,180+60]) translate([INT_OD/2-0.8,-1.25,B_L]) cube([3,2.5,B_SH+1]);
    }
}

// ---------------- P07 Retentor de motor (imprimir 2x) ----------------
module P07() {
    difference(){
        cylinder(d=44, h=3);
        translate([0,0,-1]) cylinder(d=RET_ID, h=5);
        for (a=[90,270]) rotate([0,0,a]) translate([19,0,0]) {
            translate([0,0,-1]) cylinder(d=3.4,h=5);
            translate([0,0,1.3]) cylinder(d1=3.4,d2=6.6,h=1.71);   // escareado p/ cabeca chata
        }
    }
}

// ---------------- Vista montada ----------------
module ALL() {
    zF = B_L;                               // base do fin can encosta no topo do booster (ombro entra 24 mm)
    zA = zF + FS_L - (AVB_L-AVB_BAND)/2;    // base do acoplador da baia
    zU = zF + FS_L + AVB_BAND;              // base do tubo superior
    color("white") P06();
    translate([0,0,zF]) color("red") P05();
    translate([0,0,zA]) color("dimgray") P03();
    translate([0,0,zU]) color("white") P02();
    translate([0,0,zU+UP_L-NOSE_SH]) color("red") P01();
}

if (part=="P01") P01();
else if (part=="P01B") P01B();
else if (part=="P02") P02();
else if (part=="P03") P03();
else if (part=="P04") P04();
else if (part=="P05") P05();
else if (part=="P06") P06();
else if (part=="P07") P07();
else if (part=="ALL") ALL();
