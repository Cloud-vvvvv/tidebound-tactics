// Tidebound Tactics — 60 authored campaign maps (10 chapters x 6) plus 60 seeded
// Charted Waters maps (120 total) and 120 trial puzzles (56 authored + 64 generated).
// Layouts are compact terrain strings; see data-classes.js TERRAIN for the legend.
export const CHAPTERS = [{"num": "I", "name": "Shallows of Home", "desc": "The harbour wakes to water in the streets."}, {"num": "II", "name": "The Drowned Road", "desc": "The causeway east is sinking under the carts."}, {"num": "III", "name": "Levee Wars", "desc": "Rival wardens fight for the high walls."}, {"num": "IV", "name": "Reef of Bells", "desc": "Sunken bells ring when the tide turns."}, {"num": "V", "name": "The Sunken Court", "desc": "A drowned palace still holds court."}, {"num": "VI", "name": "Storm Ledger", "desc": "Every debt comes due in a storm."}, {"num": "VII", "name": "The Last Harbour", "desc": "One port left above the waterline."}, {"num": "VIII", "name": "Crown of the Deep", "desc": "The sea itself takes the field."}, {"num": "IX", "name": "The Boardwalk Accord", "desc": "The drowned towns rebuild on stilts and kelpwood — and arm the boardwalks."}, {"num": "X", "name": "Where the Sea Signs", "desc": "Vess the Deep offers terms. The free towns answer with a fleet."}];
// Authored maps in compact rows (one string per map, fields pipe-split):
// id|chapter|index|name|objective|terrain rows|beacon|rounds|tidePeak|
// tideEvery|players|enemies|boss|escort|salvage. objectiveText derives
// from objective+rounds, so it is not stored.
const OBJECTIVE_TEXT = {
  rout: r => `Rout the enemy force before round ${r + 1}`,
  seize: r => `Seize the tidefort beacon before round ${r + 1}`,
  defend: r => `Defend the beacon — ${r} rounds`,
  escort: r => `Escort the envoy to the beacon before round ${r + 1}`,
  survive: r => `Survive the rising tide — ${r} rounds`,
  boss: r => `Defeat the boss before round ${r + 1}`,
};
export const MAPS = [
  "c1m1|0|0|First Water|rout|..r.,W^..H.^/.Sx.f=,.xf../.^.,.^~,g..^/...xgWD...../^.r..=...TCf/....^~,....f/.....gW^f.../...^.=.f..f./.^S^,~S.....|10,4|11|2|2|spearman,archer,swordsman,cleric,knight,diver,pegasus|scout,archer,scout,scout,scout,scout,scout,scout,scout,scout,scout|||120",
  "c1m2|0|1|Sandbar Skirmish|seize|....T..,..rS/.g..f....f../....g....xC./,g..,Sg,.Sx,/f,=.W~=~S~=D/,S^~.g.DWgf,/...S...f^.../.xHx......../....f.rf....|10,2|11|2|2|spearman,archer,swordsman,cleric,knight,diver,pegasus|scout,scout,scout,scout,scout,scout,scout,scout,scout,scout,scout,scout|||145",
  "c1m3|0|2|The Fisher Huts|defend|,r,~,~,~,~,,/.S.,,S.S.S.,/,fT.....S.SD/,S..^LCC...,/,...C^CT..,./rg.fHCL^.rx,/,..H......S,/DSfgf^.,.,f,/,,,~,~,~,~,,|6,4|10|2|1|spearman,archer,swordsman,cleric,knight,diver,pegasus|scout,scout,scout,archer,scout,scout,scout,diver,diver,diver,corsair|||170",
  "c1m4|0|3|Low Meadow|escort|.f.x.fff..../...LLLLLL..g/..fg~~~~,.../...,~WW~S.^./....=WW=..C./f..H~WW~..../f..g~~~~..../...LLLHLL..f/.....f......|10,4|15|2|1|spearman,archer,swordsman,cleric,knight,diver,pegasus|scout,scout,scout,scout,scout,scout,scout,scout,scout||cleric|195",
  "c1m5|0|4|Dockside Ambush|survive|Sr.T,g~,D,SD/.gg.~,gSg~C,/.,~gg.^~,.,g/gxg.g~Sg.S../=grr=,rr=rS,/g.^.S,xx.fgf/.Sg.~g...g.,/,g~S.g.~,HS./rg,fS~,.ggf.|10,1|8|2|1|spearman,archer,swordsman,cleric,knight,diver,pegasus|scout,scout,scout,scout,scout,scout,scout,scout,scout,scout,scout,scout|||220",
  "c1m6|0|5|Captain of the Shallows|boss|.rg.HWSfLr^./...f,~g.Tffg/...,.=..L.r./..gr,~,.Lr../....,W.g=.../gS.^S~,.Lf../..gS.=..L.../...f,~,.TfCf/..T^gWg^Lx..|10,7|11|2|1|spearman,archer,swordsman,cleric,knight,diver,pegasus|scout,scout,scout,scout,scout,scout,scout,scout,scout,scout,scout,scout,scout,scout,knight|knight||245",
  "c2m1|1|0|Causeway Toll|seize|.S...H.xf.^./f..LLLLLL.../.f.g~~~~,..,/...,~WW~,D../....=WW=.,C./f.x,~WW~S.f./...^~~~~,..r/...LLgLLL.f./.^.^......fS|10,4|10|2|1|archer,swordsman,cleric,knight,diver,pegasus,tidecaller|scout,scout,scout,scout,scout,scout,scout,scout,scout,scout,scout,scout|||180",
  "c2m2|1|1|Marsh Crossing|defend|..Sg~,^g,~g./g,~,g.g~g.,x/r,gSg~g,.gC,/,.S~gg.H~S../=rrr=rCr=rrr/x.,.g...^~,g/gg~g.S^g..^./D,.g,~S.,.g./g.g~,,gg~.r.|6,4|9|2|1|archer,swordsman,cleric,knight,diver,pegasus,tidecaller|scout,scout,scout,scout,scout,scout,scout,scout,scout,scout,scout,scout,scout,scout|||205",
  "c2m3|1|2|The Broken Bridge|escort|..gT,W,gLf../...^,~g.Tf../.f.f.=..L..^/.^g.g~S.Lx.^/^f..,W..=f.x/....,~.HL.../..g.f=.xLfC./f...S~,.T.^./.f..,WSDLr..|10,6|14|2|1|archer,swordsman,cleric,knight,diver,pegasus,tidecaller|scout,scout,scout,scout,scout,scout,scout,scout,scout,scout||cleric|230",
  "c2m4|1|3|Cart and Current|survive|r..x.,WS..../..^..D=,..../.fx...,~..../..^..SWg..../r.....=.^.C./..f^.,~,xx.^/^g....gW,.^f/......=,...S/.....S~H.f..|10,4|7|2|1|archer,swordsman,cleric,knight,diver,pegasus,tidecaller|scout,scout,scout,scout,scout,scout,scout,scout,scout,scout,scout,scout,scout,scout|||255",
  "c2m5|1|4|Road of Reeds|rout|......HS...f/...ff^,..fC./....H......./,..Dg^.g.,,,/r,=SW~=~S~=./.,.~,.^.W,.,/..g,....,x../....x..,.^../..,..^fx....|10,1|11|2|1|archer,swordsman,cleric,knight,diver,pegasus,tidecaller|scout,scout,scout,scout,scout,scout,scout,scout,scout,scout,scout,scout|||280",
  "c2m6|1|5|Warden of the Road|boss|,,,~,~,~,~,./.,fS.f.g..^,/,^......^f,r/Dgr.^LTLH.,,/,f..C^CL.g.D/Dgr.TT^C.^x,/,..S..T...,D/.g.g.gf,.S.,/,,,~,~,~,~,r|6,4|12|2|1|archer,swordsman,cleric,knight,diver,pegasus,tidecaller|scout,scout,scout,scout,scout,scout,scout,scout,scout,scout,scout,scout,scout,scout,scout,warden|warden||305",
  "c3m1|2|0|Levee Line|defend|rr.ggWSrrf^f/rrfrr=frrrrr/rrrHr,~rrrrr/rrrr^Wrrrrff/rrrf^=CHxrCf/rr^r,~,rrrrr/rrrDr^Wrxrrr/^rTrr=grrxrr/rrrr^~grrfrr|6,4|9|2|1|swordsman,cleric,knight,diver,pegasus,tidecaller,crossbow|spearman,cleric,lancer,warden,crossbow,lancer,diver,gullrider,lancer|||240",
  "c3m2|2|1|Stone and Salt|escort|rxr,frg.^rrr/rrrrrr^D,rrS/gxrrHrrrfrCr/^gfr,xxSrgrr/..=,W~=~^~=r/,,,~,,r,W,rf/rrr,fr^^STrr/rrrr^rxrfrr^/rgrSrrrfrrrr|10,2|13|2|1|swordsman,cleric,knight,diver,pegasus,tidecaller,crossbow|scout,scout,scout,scout,scout,cleric,scout,scout,scout||cleric|265",
  "c3m3|2|2|The Sluice Gate|survive|,.,~,~,~,~,r/.gr,^gr,^,r,/,frHT^^rrrg,/DrrrCTLLfrr,/,r.rCLCCrr,,/.,rr^^CLxrr,/,frrrfrrgr,./rrx,xgr,xrr,/,,,~,~,~,~,D|6,4|10|2|1|swordsman,cleric,knight,diver,pegasus,tidecaller,crossbow|lancer,cleric,warden,axebearer,spearman,diver,diver,gullrider,lancer|||290",
  "c3m4|2|3|High Wall|rout|rrfrrrx^rrxr/rrSLLLLLL^rr/grr,~~~~Srrr/r,rr~WW~frr^/rrxr=WW=rfC./rrr,~WW~grr^/^^r,~~~~,rrr/rrrLLLLLLrr^/rrfxHrD^rrrf|10,4|14|2|1|swordsman,cleric,knight,diver,pegasus,tidecaller,crossbow|spearman,cleric,spearman,crossbow,corsair,swordsman,diver,diver,lancer|||315",
  "c3m5|2|4|Floodplain Feud|seize|frrr,g~gf,rf/rg,g~,g,g~CS/^,~,gr,~Sgrg/gr,x,~,gr^fS/=,rr=Srr=r,g/r.rfgrgrrrS./r,g,~,,,rgrr/,r~,Sgg~,rgr/fgS^,~rSggrS|10,1|10|2|1|swordsman,cleric,knight,diver,pegasus,tidecaller,crossbow|axebearer,spearman,warden,crossbow,cleric,diver,gullrider,lancer|||340",
  "c3m6|2|5|Engineer Oren's Test|boss|rrgr,WgrLxrr/r^HrS~SrT.fr/rfHrr=rrLrrr/r,grr~SrL.r^/rrrr,Wg^=rrr/rffr,~grLrrr/rfgrD=,rLfrf/x^rrg~rrTrCr/r^rf,WgrLfrr|10,7|12|2|1|swordsman,cleric,knight,diver,pegasus,tidecaller,crossbow|cleric,scout,scout,scout,scout,scout,scout,scout,scout,scout,scout,axebearer|axebearer||365",
  "c4m1|3|0|Bell Reef|escort|SSSSfSSSSS.S/SS^LLL,LLSSS/SSSS~~~~SS^S/,SSS~WW~SSSS/fSSS=WW=fSCS/SfSS~WW~TSSS/^SS,~~~~,SfS/SSgLLLLLLSSS/SSSSSSSS^SxS|10,4|13|2|1|cleric,knight,diver,pegasus,tidecaller,warden,crossbow|scout,scout,gullrider,scout,scout,archer,scout,gullrider||cleric|300",
  "c4m2|3|1|Shoal of Teeth|survive|SSSg~SSSS~gS/SS~S,gg~SSrS/,SgSS~S,SgCS/SSf~SgSS~SSS/=rrr=rrr=,rr/^SSxHSS.S~gg/gg~SSSSgDSS^/.SSgg~SSSSg./,SS~SSg,~,SS|10,2|9|2|1|cleric,knight,diver,pegasus,tidecaller,warden,crossbow|archer,scout,scout,frostmage,pegasus,siren,archer,scout,corsair,diver,siren|||325",
  "c4m3|3|2|The Diving Bells|rout|SSgS,WS^LfxS/gSS,S~S,TfSS/SSfSS=SSLfSS/SSHxS~SSLfSS/.Sf^SWSr=fSS/SrSSS~^SL.SS/S,gfS=SxLDCS/SSTgS~^STrfS/SSSSSW,fLr,S|10,6|14|2|1|cleric,knight,diver,pegasus,tidecaller,warden,crossbow|siren,corsair,diver,pegasus,tidecaller,archer,lancer,lancer,diver|||350",
  "c4m4|3|3|Coral Ambush|seize|SfSSSSWS^SSS/SSHS^S=S^SSS/SSSS^fS~SH^S/gSSSSSWSgSSS/SSSSSx=SxSCS/SSSSSS~SSSSS/SSSSSfSW,SSx/ff^SxS=^^SSS/SSSSSS~STS^^|10,4|14|2|1|cleric,knight,diver,pegasus,tidecaller,warden,crossbow|archer,scout,scout,frostmage,scout,scout,scout,siren|||375",
  "c4m5|3|4|Low Tide Market|defend|SffHS,SSxSSS/SSSSSxSrS^CS/.SSSSSSSSSSS/SSSSSSxSSgSS/rf=SW~C~S~=./fSS~SSfSWSS,/SSSSSg,SSHSS/fS^SSSx.S,SS/SSSrfTSxSSfS|6,4|10|2|1|cleric,knight,diver,pegasus,tidecaller,warden,crossbow|pegasus,tidecaller,corsair,archer,siren,diver,diver,lancer,diver,siren|||400",
  "c4m6|3|5|Siren of the Reef|boss|,.,~,~,~,~,r/DSfSS,HSSSS,/,.SSrSS^SSSr/fSSSLTCLSSS,/,SfSTLCLSxSD/D,SS^LT^SS.,/,SSSSSDSSxS,/,SSSfSSSxSS,/,,,~,~,~,~,f|6,4|13|2|1|cleric,knight,diver,pegasus,tidecaller,warden,crossbow|scout,scout,scout,scout,scout,scout,scout,scout,scout,scout,scout,scout,siren|siren||425",
  "c5m1|4|0|Sunken Steps|survive|xxxfSW,xxx^^/xgfxf=Sxxxxx/.xxxfx~,xxxf/xxxfgWgxxxxx/xxxHf=TxxxCx/x^xf,~Sxxxx./xxx,x,WSxxxx/xxxfx=^xxxff/,xxxS~gHSxxx|10,4|8|3|1|knight,diver,pegasus,cleric,warden,corsair,crossbow,axebearer|knight,ballista,warden,gullrider,swordsman,frostmage,gullrider,gullrider,gullrider,zephyr|||360",
  "c5m2|4|1|Court of Eels|rout|xxxxxxxxxxxx/xxxxxxxxxxxx/xxxxxxx^xxCf/,,xxSS,xxgxS/,r=gW~=~,~=,/gx,~,x,,Wxx,/xgxgxxxx,f,x/xxD,^xfxxfxx/xx.fxHxfxxxx|10,2|14|3|1|knight,diver,pegasus,bard,warden,corsair,crossbow,axebearer|gullrider,warden,frostmage,swordsman,knight,ballista,gullrider,gullrider,gullrider|||385",
  "c5m3|4|2|The Marble Flood|seize|,.g~,~,~,~,D/.,xgxSx,x,x,/,xxxgxxfxr,,/.SxxTCCTxxx,/,xxxLTCCxx,./ffxxCLC^xHx,/,xxxxxxx,x,f/DSf,fgDSx,x,/,r,~,~,~,~,,|6,4|13|3|1|knight,diver,pegasus,cleric,warden,corsair,crossbow,axebearer|ballista,gullrider,warden,frostmage,swordsman,knight,lancer,gullrider,gullrider,zephyr|||410",
  "c5m4|4|3|Throne Room Tide|defend|x^xxfxxfgxxx/^^xLLLLLLTxf/xrfS~~~~rxxx/xxxS~WW~^^xf/xxx^=WWCxxC^/xxxx~WW~Hxxr/.xxS~~~~,xxx/,xfLLLLLLxfx/xxxxfxx^Dxxx|7,4|9|3|1|knight,diver,pegasus,bard,warden,corsair,crossbow,axebearer|frostmage,gullrider,ballista,swordsman,warden,knight,frostmage,gullrider,harpooner,gullrider,gullrider,zephyr|||435",
  "c5m5|4|4|Archive of Salt|escort|^rgxgg~,x,ff/xgSx~S,,g~C,/xx~,g,,~x,xg/gx,rg~,gxxf,/=grr=grr=x,r/,rSxxxgxHx,f/xxgx~gxxxxxg/,S~gxgx~,f^f/.gSxS~S,gx.g|10,1|16|3|1|knight,diver,pegasus,cleric,warden,corsair,crossbow,axebearer|corsair,gullrider,frostmage,scout,scout,crossbow,zephyr,siren||cleric|460",
  "c5m6|4|5|The Drowned Regent|boss|xxg,xWSxLfxx/xxT^S~SxTxx,/xxxxx=xxL.xx/xxgH,~S^Lfxf/xx^x,WSf=rxx/x^fxg~xxLrxx/xxgxx=xfL.xx/x.Dxg~xxTfC./xgxx,WSxLrxf|10,7|15|3|1|knight,diver,pegasus,cleric,warden,corsair,crossbow,axebearer|frostmage,gullrider,warden,archer,lancer,swordsman,gullrider,gullrider,zephyr,siren,frostmage|frostmage||485",
  "c6m1|5|0|Ledger of Storms|rout|gggg,Mggggrg/gggLLLLLLggx/Sggg~~~~gfgS/Sggg~WW~gxgg/gggg=WW=gfCg/ggrg~WW~gggS/gg.g~~~~gHgg/ggSxLLLLLxgg/g^g,Tggggggg|10,4|13|3|1|diver,pegasus,tidecaller,cleric,warden,ballista,axebearer,lancer|tidecaller,lancer,axebearer,catapult,pyromancer,wyvern|||420",
  "c6m2|5|1|Debt Collector|seize|xggg~ggS,~gg/gx~^ggg~Mggg/,ggg,~,,ggCg/ggg~gggg~ggx/=rr,=rrr=grr/gxgggxgDg~gg/gg~gggfgg,,f/rSggg~gggggf/Sgg~gggg~Sgg|10,2|15|3|1|diver,pegasus,tidecaller,bard,warden,ballista,axebearer,lancer|catapult,pyromancer,tidecaller,wyvern,lancer,axebearer,catapult,siren|||445",
  "c6m3|5|2|Squall Line|defend|fggxgWgMLfgg/ggggg~,,T.gg/g,^gg=ggL.gg/gfggg~ggLrgg/fg^^gWC.=fgg/^gHg,~fMLrgg/.gg^g=ggLrC^/ggg,,~MgTfgf/,gfggWggL.gg|6,4|11|3|1|diver,pegasus,tidecaller,cleric,warden,ballista,axebearer,lancer|wyvern,lancer,pyromancer,axebearer,catapult,tidecaller,lancer,engineer|||470",
  "c6m4|5|3|The Insurance Fleet|escort|,gggggWgfxgg/fgxfgM=ggg^g/ggf^ggg~,xgg/ggfgggWggggg/SgD.gg=fggC^/g^^ggg~ggggg/gg.TgMgWggxg/gggggg=ggggg/gggggg~gMggf|10,4|16|3|1|diver,pegasus,tidecaller,bard,warden,ballista,axebearer,lancer|corsair,scout,tidecaller,pegasus,pyromancer,pyromancer,corsair||cleric|495",
  "c6m5|5|4|Ballast and Blame|survive|ggggggg,gggg/gg.gggggDgCg/g,ggfgx^Sgfg/gggfMggg,ggg/Df=gW~=~,~=r/,gg~^ggrW,gg/ggg^gggfgggg/gggg^gggMggg/ggg^gHg.gggg|10,1|10|3|1|diver,pegasus,tidecaller,cleric,warden,ballista,axebearer,lancer|pyromancer,tidecaller,wyvern,lancer,catapult,axebearer,lancer|||520",
  "c6m6|5|5|Admiral of Accounts|boss|,D,~,~,~,~,f/fggxxg^gggg,/,gggggg^Mgg,/,gSxTL^Tgfg,/,gggCCCC^g,./fggML^CL^gg,/,fgggg^Dfgg,/rggggg,gg,g,/,.,~,~,~,~,r|6,4|13|3|1|diver,pegasus,tidecaller,cleric,warden,ballista,axebearer,lancer|pyromancer,tidecaller,axebearer,catapult,lancer,wyvern,pyromancer,wyvern|wyvern||545",
  "c7m1|6|0|Last Harbour|seize|f^DD,W,DTxDD/DfDDg=MDDDSD/DDDHDD~SDDDD/DDDfgWSDMDDD/rDDfM=DDD^Cf/DDDxS~,DD^DD/DDDfDSW,DgDD/DDDfD=DDDDfD/DD,^g~,,DDDD|10,4|13|3|1|pegasus,tidecaller,cleric,corsair,ballista,knight,axebearer,siren|ballista,knight,pegasus,crossbow,cleric,siren,warden,gullrider,zephyr,engineer|||480",
  "c7m2|6|1|Lantern Row|defend|Dg^DH^DxHDDD/gDDDfDDDD^DD/DDDDfDgDDDCD/gDDf,MDDD,f,/,f=SW~C~g~=f/,f,~gMDDW,D,/DfDDDDDD^DDD/D,fDDDTDxDDD/DDDfDDDMDDDD|6,4|9|3|1|pegasus,tidecaller,bard,corsair,ballista,knight,axebearer,siren|lancer,cleric,siren,warden,pegasus,crossbow,crossbow,siren,zephyr,engineer|||505",
  "c7m3|6|2|The Final Dock|escort|,.,~,~,~,~,r/r,DDD,DSDSr,/,.DDDHDDDD^,/r,DD^LCTDDf,/,DDTCTCLDD,f/DSDDTCT^M^D,/,DDDDxDMDDg./.,D,HfD^DSD,/,r,~,~,~,~,D|6,4|16|3|1|pegasus,tidecaller,cleric,corsair,ballista,knight,axebearer,siren|gullrider,scout,archer,scout,cleric,archer,scout,scout,archer||cleric|530",
  "c7m4|6|3|Harbourmaster's Stand|survive|fDDDDDM^DDDD/DDHLLLLLLDrD/xDD,~~~~,DDD/SDD,~WW~S^DD/DDDD=WW=f^CD/DDDg~WW~DDxD/^^D,~~~~SDDD/fDDLLLLLLD^D/DDDDDDDfDDfD|10,4|9|3|1|pegasus,tidecaller,bard,corsair,ballista,knight,axebearer,siren|pegasus,crossbow,knight,cleric,ballista,warden,pegasus,siren,zephyr,engineer|||555",
  "c7m5|6|4|Evacuation Tide|rout|,,SHDg~,DSDr/DgS,~D,Sg~CS/.,~DgSM~SDgg/gDSD,~ggDSrS/=grH=,rr=rS,/gr,D.DgxDD,./DDS,~,D,DgfS/,S~,,g,~gDSg/,g,r,~D,gSr,|10,1|14|3|1|pegasus,tidecaller,cleric,corsair,ballista,knight,axebearer,siren|siren,knight,warden,ballista,pegasus,crossbow,cleric,zephyr|||580",
  "c7m6|6|5|Keeper of the Light|boss|DDgfMWgDxfDD/DDDSD~gxTrDD/^DfDD=DxLfDD/r^gD^~DDLr^D/DDHTMWDg=.DD/DDDrg~,DLrDD/DDgDD=DDL.SD/,DDD,~DDT.CD/DDDDMWgDL.Df|10,7|14|3|1|pegasus,tidecaller,cleric,corsair,ballista,knight,axebearer,siren|gullrider,cleric,scout,scout,siren,archer,archer,gullrider,gullrider,engineer,archer,crossbow|crossbow||605",
  "c8m1|7|0|Deep Approach|defend|.^.,,x,,f,,,/,,,LLLLLL,,^/,,f,~~~~,H,x/f^,g~WW~Mf,,/r,,,=WWC,,C,/f,,,~WW~,,,,/,,,,~~~~,,,,/,f,LLLLLLHSf/f.,D^,.,,.,f|7,4|9|3|1|tidecaller,cleric,warden,ballista,knight,wyvern,siren,crossbow|tidecaller,wyvern,spirit,knight,frostmage,turtle,diver,zephyr|||540",
  "c8m2|7|1|The Sunken Crown|escort|,,,g~,,,,~gf/,,~,,,g~,,,,/D,g,,~,,SgC,/,,,~,g,g~,,,/=rxS=rrr=Hrr/,,,,g,f,D~^g/g,~gM,,x^,f,/r,,g,~M,,Tg,/,,,~,,g,~,,,|10,2|15|3|1|tidecaller,bard,warden,ballista,knight,wyvern,siren,crossbow|corsair,pegasus,archer,scout,tidecaller,corsair||cleric|565",
  "c8m3|7|2|Trench of Bells|survive|,,g,,W,MHr,,/,^,fg~,xTr,./,,,,^=,,T.,,/^,g,,~,,LH,,/,,,S,W,,=D,,/,,,^,~,,xx,,/,rgf,=gfLfC,/,,,,,~g,Tf,,/^,g,rWf^Lr,,|10,6|11|3|1|tidecaller,cleric,warden,ballista,knight,wyvern,siren,crossbow|ballista,spirit,knight,turtle,wyvern,frostmage,tidecaller,zephyr|||590",
  "c8m4|7|3|Where Maps End|rout|,,^,f,W,^,,,/,^D,,,=,f,,,/,r^,,^,~,,,./,,,M,,WS,.r,/,,,HS,=,,xC,/,,f,,M~g,,,,/r,,,,,,W,,f,/,^,,,,=,x,,,/,,,H,,~,fS,,|10,4|17|3|1|tidecaller,bard,warden,ballista,knight,wyvern,siren,crossbow|tidecaller,spirit,knight,wyvern,turtle,frostmage,ballista|||615",
  "c8m5|7|4|The Ninth Wave|seize|,S,,,M,,,,,,/,f,,M,D,T^C,/,,,x.,,,g,rf/,f,,,S,,fg,,/.,=,W~=~,~=./,,,~,,.,W,,,/,,,,,,^,,,,,/^,,,,,,,,,,,/Sf,,M,,,,,,,|10,1|13|3|1|tidecaller,cleric,warden,ballista,knight,wyvern,siren,crossbow|wyvern,ballista,tidecaller,knight,spirit,frostmage,turtle,harpooner|||640",
  "c8m6|7|5|Crown of the Deep|boss|,.,~,~,~,~,f/r,,S,,^,,,,,/,,,,,x,^f,,D/D,TSL^T^,,,,/,,,,TLC^,,,r/D,,,CLLT,,r,/,,,H,fM,,x,./r,,,DMg,,,,,/,.,~,~,~,~,f|6,4|14|3|1|tidecaller,cleric,warden,ballista,knight,wyvern,siren,crossbow|wyvern,tidecaller,spirit,knight,turtle,frostmage,ballista,wyvern,wyvern|wyvern||665",
  "c9m1|8|0|Stilt Town Muster|rout|BBBB.BBDBBBB/B.BHffKKf.Bf/BfB..fKKfB.B/fffffBK~fBBB/f..fDfBBDfC./BfB.fB~~.B.B/Bff..K~ffBff/f.BfBB~~B.../DBfB.BBBHBfB|10,4|13|3|1|zephyr,tidecaller,doctor,reefguard,harpooner,bannerknight,engineer,wyvern|corsair,diver,gullrider,lancer,siren,harpooner,engineer,harpooner,zephyr|||560",
  "c9m2|8|1|The Kelpwood Gate|seize|fBDB.fBfBD.B/fDf~~KKKKBBB/Bf.BHBBBB.BB/BfBBB.ffBBBB/B.BBBfBBB.Cf/fBDKfBBB~f.B/BBBKBfBH~BfB/DBfKKKKKKB.B/BD.B..BBffBB|10,4|13|3|1|zephyr,tidecaller,bard,reefguard,harpooner,bannerknight,engineer,wyvern|warden,frostmage,diver,zephyr,lancer,siren,harpooner,zephyr|||580",
  "c9m3|8|2|Boardwalk Barricade|defend|fBBDfB~.BDfB/BDBB..~BB.Bf/fBBBBHB.BBDB/fffBffKfB.ff/BBBBBBCBBBBB/fBf.ffKBBBff/BB.BfB~BfBBf/ffBfBDBBB.Bf/f.BBBBKBH..B|6,4|8|3|1|zephyr,tidecaller,doctor,reefguard,harpooner,bannerknight,engineer,wyvern|corsair,lancer,diver,siren,zephyr,doctor,bannerknight,frostmage,harpooner,zephyr|||600",
  "c9m4|8|3|Envoy of the Accord|escort|fBBDKKKKBfBf/BBHf~BBKDDfH/.BfHBBBBBBCf/.B.DKKKK.H.B/fBBfBBBBffBB/fH.BKHBKBBBB/DfB.KKKKBff./fffBKBBKffBf/fBBBBBBBBBD.|10,2|15|3|1|zephyr,tidecaller,bard,reefguard,harpooner,bannerknight,engineer,wyvern|gullrider,corsair,siren,diver,harpooner,frostmage||bard|620",
  "c9m5|8|4|Night of High Water|survive|BDBB.KBBBffB/.BfffBBBffHB/B.fBBB~~KfBf/BHffBKK~K~Bf/BBfDHBBBBBBf/B..BB.B~~Kf./fBffBB~.B~CB/ff.fHHBBBBDD/BBBB.HfBBf..|10,6|9|3|1|zephyr,tidecaller,doctor,reefguard,harpooner,bannerknight,engineer,wyvern|siren,diver,corsair,wyvern,zephyr,doctor,reefguard,harpooner,zephyr|||640",
  "c9m6|8|5|The Kelpwood Leviathan|boss|BfBB.BBBBB.f/BBfK~BB...../B..BKK.BBDBB/BBBBfBBBf.DB/BBB..BKKBBCB/BBBBB.fKKBBf/HD.BDfBf~KDB/fBBBB..fBKDB/ff..DBfBBBBB|10,4|14|3|1|zephyr,tidecaller,doctor,reefguard,harpooner,bannerknight,engineer,wyvern|diver,siren,harpooner,doctor,bannerknight,zephyr,harpooner,zephyr,turtle|turtle||680",
  "c10m1|9|0|Terms of Surrender|seize|LLxLxW~.Lx.^/^.Lx.LKWLLf^/x^xTT^WW^^LL/^Tx^T^==xxT^/LL.^x^KWT^C^/LT^^^WKxLL.^/^T^.^^==xL../xL^x..W~LxT^/^fx.^.x==..T|10,4|13|3|1|wyvern,reefguard,tidecaller,doctor,bannerknight,harpooner,zephyr,engineer|knight,ballista,spirit,frostmage,zephyr,engineer,zephyr|||640",
  "c10m2|9|1|The Last Levee|defend|^L.Lx.xL^Lx./^.LKKWWWWL^./x.^=^^.x=^x^/^fLK^x.LW^Lx/LL^Wx.C^W^x^/L.x~LL..K.L./^^.=LfL^=xfT/^.LKWWWWK^L^/xx.^LL^^^.x^|6,4|8|3|1|wyvern,reefguard,tidecaller,bard,bannerknight,harpooner,zephyr,engineer|wyvern,knight,spirit,ballista,doctor,bannerknight,lancer,pyromancer|||660",
  "c10m3|9|2|Carry the Seal|escort|TL^xWWKKxx^L/f^xxKLxKLL../^TTLWx.W^fLx/^xx.====xLLx/.L.LWx^KxxTL/xT.LK^^K^L.L/xLL.KWKKL^Cx/L^^.=Lx=^xx./T.Lx=.L=f^.L|10,6|15|3|1|wyvern,reefguard,tidecaller,doctor,bannerknight,harpooner,zephyr,engineer|zephyr,siren,knight,harpooner,ballista||cleric|680",
  "c10m4|9|3|When Bells Drown|survive|..^L^^W^.Lx^/..^T^^W^x^x^/fL^^T.K^x.Cx/^.L.^^=xLLx^/xL===x=L====/..LTL.Wx.^^T/LL.x^LK^fLx./L.^xxx=Lx.xL/^^..^fW^Lx.L|10,2|9|3|1|wyvern,reefguard,tidecaller,bard,bannerknight,harpooner,zephyr,engineer|tidecaller,spirit,wyvern,reefguard,pyromancer,doctor,ballista|||700",
  "c10m5|9|4|Fleet of the Free Towns|rout|LL...f^x^x^^/TLL^x~L^^^^^/fLLxxLWWKW.L/LxLLx=^.==x./xL.T.KWLW~Cf/xT^xLW~^WW^L/^^.x.LWKKx.^/^.x.x=x^^f^x/Lx..f=Lxx^LL|10,4|14|3|1|wyvern,reefguard,tidecaller,doctor,bannerknight,harpooner,zephyr,engineer|knight,wyvern,ballista,spirit,bannerknight,lancer,pyromancer,zephyr|||720",
  "c10m6|9|5|Vess, Voice of the Tide|boss|L.~W.^^Lx^L^/^xxKWL^T.x^./LxxL~WLxLxL^/xLLLx==f^.^./xL^.^f==^xC./xxx^LLL~K^xf/Lx^L^LL^~KxL/x^^xf.LT^==./xLTL.^^fx^xL|10,4|15|3|1|wyvern,reefguard,tidecaller,doctor,bannerknight,harpooner,zephyr,engineer|spirit,tidecaller,bannerknight,ballista,doctor,reefguard,zephyr,reefguard,wyvern|wyvern||780",
].map(row => {
  const [id, chapter, index, name, objective, rows, beacon, rounds, tidePeak,
    tideEvery, players, enemies, boss, escort, salvage] = row.split('|');
  return {
    id, chapter: +chapter, index: +index, name, objective,
    objectiveText: OBJECTIVE_TEXT[objective](+rounds),
    rows: rows.split('/'), beacon: beacon.split(',').map(Number),
    rounds: +rounds, tidePeak: +tidePeak, tideEvery: +tideEvery,
    players: players.split(','), enemies: enemies.split(','),
    boss: boss || null, escort: escort || null, salvage: +salvage,
  };
});
const AUTHORED_TRIALS = [{"id": "trial1", "name": "One Clean Shot", "goal": "rout", "players": ["spearman", "archer", "swordsman", "cleric"], "enemies": ["spearman", "archer"], "tide": 1, "seed": 7000, "mapIndex": 0}, {"id": "trial2", "name": "Bridge Toll", "goal": "seize", "players": ["archer", "swordsman", "cleric", "knight", "diver"], "enemies": ["swordsman", "scout", "spearman"], "tide": 2, "seed": 7017, "mapIndex": 7}, {"id": "trial3", "name": "Two Birds", "goal": "boss", "players": ["swordsman", "cleric", "knight", "diver", "pegasus", "tidecaller"], "enemies": ["archer", "corsair", "swordsman", "scout"], "tide": 3, "seed": 7034, "mapIndex": 14}, {"id": "trial4", "name": "The Drowning Archer", "goal": "rout", "players": ["cleric", "knight", "diver", "pegasus"], "enemies": ["scout", "spearman"], "tide": 1, "seed": 7051, "mapIndex": 21}, {"id": "trial5", "name": "High Ground", "goal": "rout", "players": ["knight", "diver", "pegasus", "tidecaller", "scout"], "enemies": ["corsair", "swordsman", "scout"], "tide": 2, "seed": 7068, "mapIndex": 28}, {"id": "trial6", "name": "Splash Zone", "goal": "seize", "players": ["diver", "pegasus", "tidecaller", "scout", "warden", "corsair"], "enemies": ["spearman", "archer", "corsair", "swordsman"], "tide": 3, "seed": 7085, "mapIndex": 35}, {"id": "trial7", "name": "Knock Him In", "goal": "boss", "players": ["pegasus", "tidecaller", "scout", "warden"], "enemies": ["knight"], "tide": 1, "seed": 7102, "mapIndex": 42}, {"id": "trial8", "name": "Heal or Fall", "goal": "rout", "players": ["tidecaller", "scout", "warden", "corsair", "ballista"], "enemies": ["archer", "crossbow", "scout"], "tide": 2, "seed": 7119, "mapIndex": 1}, {"id": "trial9", "name": "Seize in One", "goal": "rout", "players": ["scout", "warden", "corsair", "ballista", "spearman", "archer"], "enemies": ["knight", "diver", "spearman", "knight"], "tide": 3, "seed": 7136, "mapIndex": 8}, {"id": "trial10", "name": "Boss at Half", "goal": "seize", "players": ["warden", "corsair", "ballista", "spearman"], "enemies": ["crossbow", "scout"], "tide": 1, "seed": 7153, "mapIndex": 15}, {"id": "trial11", "name": "Crossfire", "goal": "boss", "players": ["corsair", "ballista", "spearman", "archer", "swordsman"], "enemies": ["diver", "spearman", "knight"], "tide": 2, "seed": 7170, "mapIndex": 22}, {"id": "trial12", "name": "The Levee Gap", "goal": "rout", "players": ["ballista", "spearman", "archer", "swordsman", "cleric", "knight"], "enemies": ["archer", "crossbow", "scout"], "tide": 3, "seed": 7187, "mapIndex": 29}, {"id": "trial13", "name": "Turtle Soup", "goal": "rout", "players": ["spearman", "archer", "swordsman", "cleric"], "enemies": ["warden", "crossbow"], "tide": 1, "seed": 7204, "mapIndex": 36}, {"id": "trial14", "name": "Gull's Gambit", "goal": "seize", "players": ["archer", "swordsman", "cleric", "knight", "diver"], "enemies": ["spearman", "lancer", "axebearer"], "tide": 2, "seed": 7221, "mapIndex": 43}, {"id": "trial15", "name": "Poison Clock", "goal": "boss", "players": ["swordsman", "cleric", "knight", "diver", "pegasus", "tidecaller"], "enemies": ["crossbow", "cleric", "warden", "crossbow"], "tide": 3, "seed": 7238, "mapIndex": 2}, {"id": "trial16", "name": "Charge Lane", "goal": "rout", "players": ["cleric", "knight", "diver", "pegasus"], "enemies": ["lancer", "axebearer"], "tide": 1, "seed": 7255, "mapIndex": 9}, {"id": "trial17", "name": "Frozen Flood", "goal": "rout", "players": ["knight", "diver", "pegasus", "tidecaller", "scout"], "enemies": ["cleric", "warden", "crossbow"], "tide": 2, "seed": 7272, "mapIndex": 16}, {"id": "trial18", "name": "Banner Play", "goal": "seize", "players": ["diver", "pegasus", "tidecaller", "scout", "warden", "corsair"], "enemies": ["axebearer", "spearman", "lancer", "axebearer"], "tide": 3, "seed": 7289, "mapIndex": 23}, {"id": "trial19", "name": "Second Wind", "goal": "boss", "players": ["pegasus", "tidecaller", "scout", "warden"], "enemies": ["diver", "archer"], "tide": 1, "seed": 7306, "mapIndex": 30}, {"id": "trial20", "name": "Spirit Caller", "goal": "rout", "players": ["tidecaller", "scout", "warden", "corsair", "ballista"], "enemies": ["siren", "pegasus", "tidecaller"], "tide": 2, "seed": 7323, "mapIndex": 37}, {"id": "trial21", "name": "Overwatch Trap", "goal": "rout", "players": ["scout", "warden", "corsair", "ballista", "spearman", "archer"], "enemies": ["archer", "corsair", "diver", "archer"], "tide": 3, "seed": 7340, "mapIndex": 44}, {"id": "trial22", "name": "The Narrow Dock", "goal": "seize", "players": ["warden", "corsair", "ballista", "spearman"], "enemies": ["pegasus", "tidecaller"], "tide": 1, "seed": 7357, "mapIndex": 3}, {"id": "trial23", "name": "Catapult Math", "goal": "boss", "players": ["corsair", "ballista", "spearman", "archer", "swordsman"], "enemies": ["corsair", "diver", "archer"], "tide": 2, "seed": 7374, "mapIndex": 10}, {"id": "trial24", "name": "Siren's Pull", "goal": "rout", "players": ["ballista", "spearman", "archer", "swordsman", "cleric", "knight"], "enemies": ["tidecaller", "siren", "pegasus", "tidecaller"], "tide": 3, "seed": 7391, "mapIndex": 17}, {"id": "trial25", "name": "Blink Strike", "goal": "rout", "players": ["spearman", "archer", "swordsman", "cleric"], "enemies": ["swordsman", "knight"], "tide": 1, "seed": 7408, "mapIndex": 24}, {"id": "trial26", "name": "Mark and Finish", "goal": "seize", "players": ["archer", "swordsman", "cleric", "knight", "diver"], "enemies": ["frostmage", "ballista", "gullrider"], "tide": 2, "seed": 7425, "mapIndex": 31}, {"id": "trial27", "name": "Shield Wall", "goal": "boss", "players": ["swordsman", "cleric", "knight", "diver", "pegasus", "tidecaller"], "enemies": ["knight", "warden", "swordsman", "knight"], "tide": 3, "seed": 7442, "mapIndex": 38}, {"id": "trial28", "name": "Riptide Alley", "goal": "rout", "players": ["cleric", "knight", "diver", "pegasus"], "enemies": ["ballista", "gullrider"], "tide": 1, "seed": 7459, "mapIndex": 45}, {"id": "trial29", "name": "Crit or Bust", "goal": "rout", "players": ["knight", "diver", "pegasus", "tidecaller", "scout"], "enemies": ["warden", "swordsman", "knight"], "tide": 2, "seed": 7476, "mapIndex": 4}, {"id": "trial30", "name": "The Last Lantern", "goal": "seize", "players": ["diver", "pegasus", "tidecaller", "scout", "warden", "corsair"], "enemies": ["gullrider", "frostmage", "ballista", "gullrider"], "tide": 3, "seed": 7493, "mapIndex": 11}, {"id": "trial31", "name": "Escort Sprint", "goal": "boss", "players": ["pegasus", "tidecaller", "scout", "warden"], "enemies": ["wyvern", "catapult"], "tide": 1, "seed": 7510, "mapIndex": 18}, {"id": "trial32", "name": "Defend the Hut", "goal": "rout", "players": ["tidecaller", "scout", "warden", "corsair", "ballista"], "enemies": ["pyromancer", "lancer", "axebearer"], "tide": 2, "seed": 7527, "mapIndex": 25}, {"id": "trial33", "name": "Reef Ambush", "goal": "rout", "players": ["scout", "warden", "corsair", "ballista", "spearman", "archer"], "enemies": ["tidecaller", "wyvern", "catapult"], "tide": 3, "seed": 7544, "mapIndex": 32}, {"id": "trial34", "name": "Storm Cross", "goal": "seize", "players": ["warden", "corsair", "ballista", "spearman"], "enemies": ["lancer", "axebearer"], "tide": 1, "seed": 7561, "mapIndex": 39}, {"id": "trial35", "name": "Inspire Chain", "goal": "boss", "players": ["corsair", "ballista", "spearman", "archer", "swordsman"], "enemies": ["tidecaller", "wyvern", "catapult"], "tide": 2, "seed": 7578, "mapIndex": 46}, {"id": "trial36", "name": "Dive Bomb", "goal": "rout", "players": ["ballista", "spearman", "archer", "swordsman", "cleric", "knight"], "enemies": ["pyromancer", "lancer", "axebearer"], "tide": 3, "seed": 7595, "mapIndex": 5}, {"id": "trial37", "name": "Thorn Garden", "goal": "rout", "players": ["spearman", "archer", "swordsman", "cleric"], "enemies": ["ballista", "pegasus"], "tide": 1, "seed": 7612, "mapIndex": 12}, {"id": "trial38", "name": "Siege Line", "goal": "seize", "players": ["archer", "swordsman", "cleric", "knight", "diver"], "enemies": ["cleric", "warden", "siren"], "tide": 2, "seed": 7629, "mapIndex": 19}, {"id": "trial39", "name": "Final Puzzle I", "goal": "boss", "players": ["swordsman", "cleric", "knight", "diver", "pegasus", "tidecaller"], "enemies": ["pegasus", "crossbow", "knight", "cleric"], "tide": 3, "seed": 7646, "mapIndex": 26}, {"id": "trial40", "name": "Final Puzzle II", "goal": "rout", "players": ["cleric", "knight", "diver", "pegasus"], "enemies": ["warden", "siren"], "tide": 1, "seed": 7663, "mapIndex": 33}, {"id": "trial41", "name": "Boardwalk Blitz", "goal": "rout", "players": ["bard", "lancer", "crossbow", "gullrider"], "enemies": ["corsair", "diver"], "tide": 1, "seed": 7680, "mapIndex": 48}, {"id": "trial42", "name": "Kelpwood Ambush", "goal": "rout", "players": ["wyvern", "siren", "frostmage", "turtle"], "enemies": ["warden", "lancer", "diver"], "tide": 2, "seed": 7697, "mapIndex": 53}, {"id": "trial43", "name": "Leviathan's Shadow", "goal": "boss", "players": ["crossbow", "ballista", "axebearer", "cleric"], "enemies": ["diver", "turtle"], "tide": 3, "seed": 7714, "mapIndex": 53}, {"id": "trial44", "name": "Seal Bearer", "goal": "seize", "players": ["gullrider", "pegasus", "scout", "bard"], "enemies": ["knight", "archer"], "tide": 1, "seed": 7731, "mapIndex": 54}, {"id": "trial45", "name": "Vess's Terms", "goal": "boss", "players": ["wyvern", "tidecaller", "pyromancer", "cleric"], "enemies": ["spirit", "siren", "wyvern"], "tide": 2, "seed": 7748, "mapIndex": 59}, {"id": "trial46", "name": "Turtle Wall", "goal": "rout", "players": ["axebearer", "crossbow", "ballista", "bard"], "enemies": ["turtle", "warden"], "tide": 3, "seed": 7765, "mapIndex": 49}, {"id": "trial47", "name": "Wyvern Dive", "goal": "rout", "players": ["wyvern", "pegasus", "gullrider", "tidecaller"], "enemies": ["ballista", "archer", "cleric"], "tide": 1, "seed": 7782, "mapIndex": 57}, {"id": "trial48", "name": "Bard's Encore", "goal": "rout", "players": ["bard", "knight", "axebearer", "cleric"], "enemies": ["warden", "knight", "spearman"], "tide": 2, "seed": 7799, "mapIndex": 50}, {"id": "trial49", "name": "Catapult Crown", "goal": "rout", "players": ["catapult", "ballista", "scout", "cleric"], "enemies": ["knight", "warden", "archer"], "tide": 3, "seed": 7816, "mapIndex": 58}, {"id": "trial50", "name": "Siren's Bargain", "goal": "seize", "players": ["siren", "diver", "gullrider", "bard"], "enemies": ["corsair", "diver"], "tide": 1, "seed": 7833, "mapIndex": 51}, {"id": "trial51", "name": "Frost on Kelp", "goal": "rout", "players": ["frostmage", "tidecaller", "crossbow", "cleric"], "enemies": ["lancer", "corsair", "diver"], "tide": 2, "seed": 7850, "mapIndex": 52}, {"id": "trial52", "name": "Pyre of the Fleet", "goal": "rout", "players": ["pyromancer", "catapult", "tidecaller", "bard"], "enemies": ["knight", "spearman", "archer"], "tide": 3, "seed": 7867, "mapIndex": 58}, {"id": "trial53", "name": "Gull over the Levee", "goal": "seize", "players": ["gullrider", "scout", "pegasus", "cleric"], "enemies": ["warden", "crossbow"], "tide": 1, "seed": 7884, "mapIndex": 55}, {"id": "trial54", "name": "Crossbow Accord", "goal": "boss", "players": ["crossbow", "axebearer", "bard", "knight"], "enemies": ["crossbow", "knight"], "tide": 2, "seed": 7901, "mapIndex": 48}, {"id": "trial55", "name": "Axe of the Accord", "goal": "rout", "players": ["axebearer", "lancer", "bard", "cleric", "wyvern"], "enemies": ["turtle", "warden", "knight"], "tide": 3, "seed": 7918, "mapIndex": 56}, {"id": "trial56", "name": "The Last Puzzle", "goal": "boss", "players": ["wyvern", "turtle", "tidecaller", "bard", "ballista"], "enemies": ["spirit", "wyvern", "turtle"], "tide": 1, "seed": 7935, "mapIndex": 59}];
export const OBJECTIVE_LABEL = {"rout": "Rout the enemy force", "seize": "Seize the tidefort beacon", "defend": "Defend the beacon", "escort": "Escort the envoy to the beacon", "survive": "Survive the rising tide", "boss": "Defeat the boss"};

// ---- Charted Waters: 60 seeded generated maps (10 regions x 6) ----
// Deterministic: the same 60 maps on every load, no storage cost. Valid by
// construction — dry spawn shores, bridge/boardwalk crossings, and a carved
// foot path to the beacon if the channel would otherwise cut it off — and
// AI-vs-AI sim-checked offline for winnability. Same map shape as the
// authored campaign, so createBattle({ map }) plays them unchanged.
function chartedRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const CW_REGIONS = [
  ['Gullhaven Shallows', 'Fishing towns that charted their own flood.', [['.',40],['f',25],[',',20],['H',8],['B',7]], [['~',70],['K',30]]],
  ['The Causeway Reaches', 'Roads that refuse to drown quietly.', [['r',45],['.',25],['B',15],['f',15]], [['~',60],['W',40]]],
  ['Levee Marches', 'Every village a wall, every wall a claim.', [['L',30],['.',30],['^',20],['r',20]], [['~',60],['K',40]]],
  ['Reef of Charts', 'The maps here are drawn on kelpwood.', [['S',40],[',',25],['B',20],['f',15]], [['K',55],['R',20],['~',25]]],
  ['Sunken Parishes', 'Bells under water, congregations above it.', [['x',40],['f',25],['.',20],['H',15]], [['~',65],['K',35]]],
  ['The Marsh Ledger', 'Debts recorded in reed and mud.', [['g',45],['.',25],['f',20],[',',10]], [['~',60],['W',40]]],
  ['Port Sorrow', 'The last deep harbour that still answers letters.', [['D',40],['B',30],['.',18],['H',12]], [['~',60],['K',40]]],
  ['Trench Parishes', 'Where the sand shelves fall away.', [[',',40],['S',25],['.',20],['x',15]], [['W',55],['K',45]]],
  ['Stiltwood Reaches', 'Boardwalk towns under the Accord flag.', [['B',45],['f',25],['D',18],['H',12]], [['K',70],['~',30]]],
  ['Levee of Terms', 'The negotiating table is a fortress.', [['L',18],['^',18],['x',24],['.',30],['f',10]], [['W',50],['K',50]]],
];
export const CHARTED_CHAPTERS = CW_REGIONS.map(([name, desc], i) =>
  ({ num: `CW-${i + 1}`, name, desc }));
const CW_PLACES = ['Gullhaven','Saltmarsh','Bellwater','Kelpford','Stiltown','Deepmarket','Lanternwick',
  'Tidewall','Shoalbridge','Marshgate','Reefholm','Dockmere','Leveeton','Stormhaven','Eelwick',
  'Crownwater','Boardwalk','Siltmere','Wavecrest','Harbourlight'];
const CW_SUFFIX = ['Reach', 'Crossing', 'Approach'];
const CW_PLAYER_TIERS = [
  ['spearman','archer','swordsman','cleric','knight','diver','pegasus'],
  ['swordsman','cleric','knight','diver','pegasus','tidecaller','crossbow'],
  ['knight','diver','pegasus','cleric','warden','crossbow','axebearer','engineer'],
  ['pegasus','tidecaller','doctor','corsair','ballista','knight','harpooner','zephyr'],
  ['wyvern','reefguard','tidecaller','doctor','bannerknight','harpooner','zephyr','engineer'],
];
const CW_ENEMY_POOLS = [
  ['spearman','archer','swordsman','corsair','scout','diver'],
  ['spearman','archer','swordsman','corsair','diver','crossbow','lancer','warden','axebearer'],
  ['crossbow','lancer','warden','axebearer','siren','gullrider','frostmage','pegasus','engineer','harpooner','diver','corsair'],
  ['siren','gullrider','frostmage','pegasus','engineer','harpooner','wyvern','ballista','catapult','pyromancer','zephyr','doctor','bannerknight','knight'],
  ['wyvern','ballista','catapult','pyromancer','zephyr','doctor','bannerknight','knight','spirit','tidecaller','siren','harpooner','engineer','diver','corsair','lancer'],
];
const CW_BOSSES = ['knight','warden','axebearer','siren','frostmage','wyvern','ballista','turtle','reefguard','wyvern'];
const CW_OBJECTIVES = ['rout','seize','defend','escort','survive','boss'];
const CW_ROUNDS = { rout: 13, seize: 13, defend: 10, escort: 16, survive: 10, boss: 14 };
const CW_ENEMY_COUNT = { rout: 6, seize: 7, defend: 8, escort: 5, survive: 7, boss: 7 };
const CW_ESCORTS = ['cleric', 'bard', 'doctor', 'scout'];

function cwPick(rng, table) {
  let r = rng() * table.reduce((s, [, w]) => s + w, 0);
  for (const [ch, w] of table) { r -= w; if (r <= 0) return ch; }
  return table[table.length - 1][0];
}
function cwLayout(rng, region, shape) {
  const [, , land, water] = CW_REGIONS[region];
  const g = Array.from({ length: 9 }, () => Array.from({ length: 12 }, () => cwPick(rng, land)));
  const wet = (x, y) => { if (x >= 0 && y >= 0 && x < 12 && y < 9) g[y][x] = cwPick(rng, water); };
  if (shape === 0) { let cx = 5; for (let y = 0; y < 9; y++) { wet(cx, y); wet(cx + 1, y); cx = Math.max(4, Math.min(7, cx + [-1,0,0,1][Math.floor(rng() * 4)])); } }
  else if (shape === 1) { for (let i = 0; i < 9; i++) { wet(2 + i, i); wet(3 + i, i); } }
  else if (shape === 2) { for (let x = 3; x < 9; x++) { wet(x, 1); wet(x, 7); } for (let y = 1; y < 8; y++) { wet(3, y); wet(8, y); } }
  else if (shape === 3) { for (let y = 2; y < 7; y++) for (let x = 6; x < 10; x++) if (rng() < 0.8) wet(x, y); for (let y = 0; y < 9; y++) if (rng() < 0.6) wet(5, y); }
  else if (shape === 4) { for (let x = 0; x < 12; x++) if (rng() < 0.85) wet(x, 4); for (let y = 0; y < 9; y++) wet(6, y); }
  else { for (let y = 0; y < 9; y++) { wet(4, y); wet(7, y); if (y % 3 === 0) { wet(5, y); wet(6, y); } } }
  // crossings so foot units always have a way over the channel
  const rows = [0,1,2,3,4,5,6,7,8].sort(() => rng() - 0.5).slice(0, 3);
  for (const by of rows) for (let x = 0; x < 12; x++)
    if ('KW~R'.includes(g[by][x])) g[by][x] = region >= 8 ? 'B' : '=';
  // spawn shores stay dry land
  for (let y = 0; y < 9; y++) for (const x of [0, 1, 10, 11])
    if ('KW~RM'.includes(g[y][x])) g[y][x] = cwPick(rng, land);
  return g;
}
function cwFootPath(g, beacon) {
  const seen = new Set(['0,4']); const stack = [[0, 4]];
  while (stack.length) {
    const [x, y] = stack.pop();
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const nx = x + dx, ny = y + dy, k = nx + ',' + ny;
      if (nx >= 0 && ny >= 0 && nx < 12 && ny < 9 && !seen.has(k) && !'KW~RM'.includes(g[ny][nx])) {
        seen.add(k); stack.push([nx, ny]);
      }
    }
  }
  return seen.has(beacon.join(','));
}
function generateCharted() {
  const maps = [];
  for (let region = 0; region < 10; region++) {
    const tier = Math.min(4, Math.floor(region / 2));
    for (let index = 0; index < 6; index++) {
      const i = region * 6 + index;
      // layouts the offline sim rejected as outliers are regenerated with
      // a tweaked seed (still fully deterministic)
      const CW_SEED_TWEAK = { 5: 424242, 34: 987654, 50: 13579, 59: 24680, 14: 112233, 43: 445566 };
      const rng = chartedRng(20261215 + i * 7919 + (CW_SEED_TWEAK[i] || 0));
      const objective = CW_OBJECTIVES[(index + region) % 6];
      const beacon = objective === 'defend' ? [6, 4]
        : objective === 'escort' ? [10, 2 + (i % 3) * 2]
        : [10, 2 + (i % 3) * 2];
      const g = cwLayout(rng, region, (region + index) % 6);
      g[beacon[1]][beacon[0]] = 'C';
      if (!cwFootPath(g, beacon)) {
        for (let x = 0; x <= beacon[0]; x++)
          if ('KW~RM'.includes(g[beacon[1]][x])) g[beacon[1]][x] = 'B';
        g[beacon[1]][beacon[0]] = 'C';
      }
      const pool = CW_ENEMY_POOLS[tier];
      let count = CW_ENEMY_COUNT[objective]
        + (region <= 5 && objective !== 'escort' ? 1 : 0)
        + ((region === 2 || region === 3) && objective !== 'escort' && objective !== 'seize' ? 1 : 0)
        + (region <= 3 && objective !== 'escort' ? 1 : 0)
        + (objective === 'escort' && region === 7 ? 1 : 0)
        - (region === 6 && objective === 'defend' ? 1 : 0)
        - (region >= 4 && objective === 'boss' ? 1 : 0)
        + (region >= 4 && region <= 7 && (objective === 'rout' || objective === 'seize' || objective === 'defend') ? 1 : 0)
        + (region === 8 && (objective === 'seize' || objective === 'defend' || objective === 'survive') ? 1 : 0)
        - (region === 9 && (objective === 'rout' || objective === 'survive' || objective === 'boss') ? 1 : 0);
      const enemies = Array.from({ length: count }, () => pool[Math.floor(rng() * pool.length)]);
      let boss = null;
      if (objective === 'boss') { boss = CW_BOSSES[region]; enemies[enemies.length - 1] = boss; }
      const players = [...CW_PLAYER_TIERS[tier]];
      if (index % 2 === 1 && objective !== 'boss') {
        const healer = players.findIndex(p => p === 'cleric' || p === 'doctor');
        if (healer >= 0) players[healer] = 'bard';
      }
      const rounds = CW_ROUNDS[objective] + (region >= 7 && (objective === 'rout' || objective === 'boss') ? 1 : 0);
      maps.push({
        id: `cw${i + 1}`, chapter: 10 + region, index,
        name: `${CW_PLACES[i % 20]} ${CW_SUFFIX[Math.floor(i / 20)]}`,
        objective,
        objectiveText: objective === 'defend' ? `Defend the beacon — ${rounds} rounds`
          : objective === 'survive' ? `Survive the rising tide — ${rounds} rounds`
          : { rout: 'Rout the enemy force', seize: 'Seize the tidefort beacon',
              escort: 'Escort the envoy to the beacon', boss: 'Defeat the boss' }[objective]
            + ` before round ${rounds + 1}`,
        rows: g.map(r => r.join('')), beacon, rounds,
        tidePeak: region > 4 ? 3 : 2, tideEvery: 1,
        players, enemies, boss,
        escort: objective === 'escort' ? CW_ESCORTS[i % 4] : null,
        salvage: 200 + region * 55 + index * 15,
      });
    }
  }
  return maps;
}
export const CHARTED_MAPS = generateCharted();
export const ALL_MAPS = [...MAPS, ...CHARTED_MAPS];

// ---- 64 generated trial puzzles (57-120), solver-verified offline ----
const CW_TRIAL_A = ['Harpoon','Gale','Plague','Triage','Sandbag','Buttress','Coral','Standard',
  'Kelp','Boardwalk','Levee','Bell','Gull','Turtle','Wyvern','Siren'];
const CW_TRIAL_B = ['Drill', 'Gambit', 'Lesson', 'Test'];
function generateTrials() {
  const trials = [];
  const goals = ['rout', 'seize', 'boss'];
  for (let i = 0; i < 64; i++) {
    const rng = chartedRng(555000 + i * 104729);
    const tier = Math.min(4, Math.floor(i / 16));
    const goal = goals[i % 3];
    const roster = CW_PLAYER_TIERS[tier];
    const players = [...roster].sort(() => rng() - 0.5).slice(0, 4 + (i % 3));
    // seize puzzles are won by the first unit: make it a fast one
    if (goal === 'seize') players.sort((a, b) =>
      (['gullrider','pegasus','zephyr','scout','lancer'].includes(b) ? 1 : 0)
      - (['gullrider','pegasus','zephyr','scout','lancer'].includes(a) ? 1 : 0));
    const pool = CW_ENEMY_POOLS[tier];
    const enemyCount = goal === 'seize' ? 2 + (i % 3) : 2 + (i % 2);
    const enemies = Array.from({ length: enemyCount }, () => pool[Math.floor(rng() * pool.length)]);
    trials.push({
      id: `trial${57 + i}`,
      name: `${CW_TRIAL_A[i % 16]} ${CW_TRIAL_B[Math.floor(i / 16)]}`,
      goal, players, enemies, tide: 1 + (i % 3),
      seed: 9000 + i * 31, mapIndex: (i * 37) % 120,
    });
  }
  return trials;
}
export const TRIALS = [...AUTHORED_TRIALS, ...generateTrials()];
