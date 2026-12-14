// =====================================================================
//  BASE DE LANCAMENTO - trilho 20x20 V-slot 1,5 m, tripe, inclinacao 0-20 graus
//  Para o foguete Duck Rocket 76 (guias de trilho integradas na F10 e F13).
//  Gere cada peca com:  openscad -D 'part="B01"' -o B01.stl base_lancamento.scad
//  Imprima as pecas da base em PETG (aguenta sol e calor melhor que PLA).
//  Vista montada (com o foguete):  part="MONTAGEM"
// =====================================================================
use <foguete_76mm.scad>
part = "MONTAGEM";   // B01, B02, B03, B04, MONTAGEM, BASE
$fn = 96;

LEG_D    = 25.4;      // tubo de aluminio 1" (25,4 mm) x 1,5 mm de parede, 800 mm
LEG_L    = 800;
LEG_ANG  = 40;        // inclinacao da perna em relacao a vertical
SOCK_ID  = LEG_D + 0.5;
SOCK_OD  = SOCK_ID + 8;
SOCK_L   = 72;        // comprimento do soquete
SOCK_DEPTH = 55;      // quanto a perna entra
SOCK_R0  = 60;        // raio da boca do soquete (na mesa)
PIV_Z    = 120;       // altura do pino de articulacao (M8) no cubo
EAR_GAP  = 41;        // vao entre as orelhas (B02 tem 40)
EAR_T    = 10;
EAR_R    = 34;
LOCK_R   = 24;        // raio do rasgo de travamento (M6)
TILT_MAX = 20;
RAIL     = 20.0;      // perfil 20x20
RAIL_L   = 1500;
RAIL_IN  = 16;        // fundo do encaixe do trilho acima do pino

module tube(od, id, h) { difference(){ cylinder(d=od,h=h); translate([0,0,-1]) cylinder(d=id,h=h+2);} }
module sock_place() {     // coordenadas do soquete i (eixo z local = eixo da perna, para cima/dentro)
    for (i=[0:2]) rotate([0,0,i*120+90]) translate([SOCK_R0,0,0]) rotate([0,-LEG_ANG,0]) children();
}

// ---------------- B01 cubo central (tripe + orelhas da articulacao) ----------------
module B01() {
    difference(){
        union(){
            intersection(){
                sock_place() translate([0,0,-20]) cylinder(d=SOCK_OD, h=SOCK_L+20);
                translate([-200,-200,0]) cube([400,400,400]);
            }
            hull(){
                translate([0,0,22]) cylinder(d=60, h=1);
                translate([-36,-(EAR_GAP/2+EAR_T),62]) cube([72, EAR_GAP+2*EAR_T, 18]);
            }
            // orelhas
            for (s=[-1,1]) translate([0, s*(EAR_GAP/2+EAR_T/2), 0]) rotate([90,0,0]) translate([0,0,-EAR_T/2])
                linear_extrude(EAR_T) hull(){ translate([-36,70]) square([72,10]); translate([0,PIV_Z]) circle(r=EAR_R); }
        }
        // furos das pernas (cegos, 55 mm)
        sock_place() translate([0,0,-25]) cylinder(d=SOCK_ID, h=SOCK_DEPTH+25);
        // parafuso M5 trava cada perna (atravessa o soquete)
        sock_place() translate([0,0,30]) rotate([90,0,0]) cylinder(d=5.3, h=60, center=true);
        // vao entre as orelhas
        translate([-60,-EAR_GAP/2,80]) cube([120, EAR_GAP, 200]);
        // pino de articulacao M8
        translate([0,0,PIV_Z]) rotate([90,0,0]) cylinder(d=8.4, h=100, center=true);
        // rasgo em arco para o parafuso de trava M6 (-20 a +20 graus)
        for (a=[-TILT_MAX:1:TILT_MAX-1]) hull(){
            translate([LOCK_R*cos(a),0,PIV_Z+LOCK_R*sin(a)]) rotate([90,0,0]) cylinder(d=6.5,h=100,center=true,$fn=24);
            translate([LOCK_R*cos(a+1),0,PIV_Z+LOCK_R*sin(a+1)]) rotate([90,0,0]) cylinder(d=6.5,h=100,center=true,$fn=24);
        }
        // escala gravada 0/5/10/15/20 graus (face externa das orelhas)
        for (s=[-1,1]) for (a=[-20:5:20]) translate([0, s*(EAR_GAP/2+EAR_T), PIV_Z]) rotate([0,-a,0])
            translate([LOCK_R+5, -0.8, -0.6]) cube([abs(a)%10==0 ? 4 : 2.5, 1.6, 1.2], center=false);
        // furo central de dreno / estaca de ancoragem
        translate([0,0,-1]) cylinder(d=9, h=60);
    }
}

// ---------------- B02 suporte do trilho (gira no pino M8) ----------------
// origem = eixo do pino; trilho para +z
module B02() {
    W = EAR_GAP - 1;
    difference(){
        union(){
            rotate([90,0,0]) translate([0,0,-W/2]) linear_extrude(W) hull(){
                circle(r=32);
                translate([-22.6,-28]) square([45.2, 1]);
            }
            translate([-17,-W/2,0]) cube([34, W, 72]);
        }
        rotate([90,0,0]) cylinder(d=8.4, h=W+2, center=true);                       // pino M8
        translate([LOCK_R,0,0]) rotate([90,0,0]) cylinder(d=6.5, h=W+2, center=true); // trava M6
        translate([-(RAIL+0.5)/2, -(RAIL+0.5)/2, RAIL_IN]) cube([RAIL+0.5, RAIL+0.5, 100]); // encaixe do trilho
        // 2 parafusos M5 + porca-martelo no canal do trilho (lado +x)
        for (z=[RAIL_IN+14, RAIL_IN+42]) translate([0,0,z]) rotate([0,90,0]) cylinder(d=5.4, h=40);
        for (z=[RAIL_IN+14, RAIL_IN+42]) translate([15,0,z]) rotate([0,90,0]) cylinder(d=10, h=10);
    }
}

// ---------------- B03 pe da perna (imprimir 3x) - furo para estaca de 8 mm ----------------
module B03() {
    difference(){
        union(){
            cylinder(d=70, h=5);
            hull(){
                translate([0,0,0]) cylinder(d=40, h=5);
                translate([0,0,8]) rotate([0,-LEG_ANG,0]) translate([0,0,0]) cylinder(d=SOCK_OD, h=1);
            }
            translate([0,0,8]) rotate([0,-LEG_ANG,0]) cylinder(d=SOCK_OD, h=38);
        }
        translate([0,0,8]) rotate([0,-LEG_ANG,0]) translate([0,0,4]) cylinder(d=SOCK_ID, h=60);
        translate([24,0,-1]) cylinder(d=8.5, h=20);          // estaca
        translate([-24,0,-1]) cylinder(d=8.5, h=20);
        translate([-100,-100,-50]) cube([200,200,50]);       // corta abaixo da mesa
    }
}

// ---------------- B04 tampa do topo do trilho ----------------
module B04() {
    difference(){
        hull(){ translate([-13,-13,0]) cube([26,26,12]); translate([-9,-9,12]) cube([18,18,4]); }
        translate([-(RAIL+0.4)/2,-(RAIL+0.4)/2,-1]) cube([RAIL+0.4, RAIL+0.4, 11]);
    }
}

// ---------------- itens comprados (so para a vista) ----------------
module rail2020(L) {
    color([0.75,0.77,0.80]) difference(){
        translate([-RAIL/2,-RAIL/2,0]) cube([RAIL,RAIL,L]);
        for (a=[0:90:270]) rotate([0,0,a]) translate([RAIL/2-6,-3.1,-1]) cube([7,6.2,L+2]);
        translate([0,0,-1]) cylinder(d=4.2,h=L+2,$fn=16);
    }
}
module deflector() {   // chapa de aco 3 mm 120x140 inclinada 30 graus, presa por 2 barras chatas de aco
    color([0.30,0.30,0.32]) translate([-72,0,0]) rotate([0,-30,0]) translate([-60,-70,-3]) cube([120,140,3]);
    color([0.50,0.50,0.53]) for (s=[-1,1]) translate([-60, s*(RAIL/2+1.5)-1.5, -10]) cube([60, 3, 25]);
}

HUB_Z = 581;                          // base do cubo acima do chao
module leg_world(i) {
    rotate([0,0,i*120+90]) translate([SOCK_R0,0,HUB_Z]) rotate([0,-LEG_ANG,0]) translate([0,0,-(LEG_L-SOCK_DEPTH)])
        color([0.80,0.82,0.85]) cylinder(d=LEG_D, h=LEG_L);
}
module foot_world(i) {
    rotate([0,0,i*120+90]) translate([SOCK_R0 + (LEG_L-SOCK_DEPTH)*sin(LEG_ANG) + 2.6, 0, 0])
        rotate([0,0,180]) mirror([1,0,0]) color([0.15,0.15,0.17]) B03();
}

module BASE(tilt=0) {
    color([0.15,0.15,0.17]) translate([0,0,HUB_Z]) B01();
    for (i=[0:2]) leg_world(i);
    for (i=[0:2]) foot_world(i);
    translate([0,0,HUB_Z+PIV_Z]) rotate([0,-tilt,0]) {
        color([0.85,0.12,0.10]) B02();
        translate([0,0,RAIL_IN]) {
            rail2020(RAIL_L);
            color([0.15,0.15,0.17]) translate([0,0,RAIL_L-10]) B04();
            translate([0,0,100]) deflector();
            children();
        }
    }
}

ROCKET_Z = 170;   // traseira do foguete acima do pe do trilho
module MONTAGEM() {
    BASE(0) translate([-(RAIL/2 + 6 + 38), 0, ROCKET_Z]) rotate([0,0,-45]) ROCKET(false);
}

if (part=="B01") B01();
else if (part=="B02") translate([0,0,(EAR_GAP-1)/2]) rotate([90,0,0]) B02();   // imprime deitado: lateral na mesa
else if (part=="B03") B03();
else if (part=="B04") B04();
else if (part=="BASE") BASE(0);
else if (part=="MONTAGEM") MONTAGEM();

// vista explodida das pecas impressas (so para imagem)
if (part=="PECAS_BASE") {
    color([0.15,0.15,0.17]) B01();
    color([0.85,0.12,0.10]) translate([170,0,0]) B02();
    color([0.15,0.15,0.17]) translate([290,0,0]) B03();
    color([0.15,0.15,0.17]) translate([390,0,0]) B04();
}
