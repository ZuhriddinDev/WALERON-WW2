import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js';
import {SSRPass} from 'three/addons/postprocessing/SSRPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {CSM} from 'three/addons/csm/CSM.js';
import {Vector3,ShaderChunk} from 'three';

export function worldFX(env,water){
  const {camera,renderer,scene,bar,sun}=env;
  let composer,csm,width,height;
  const materials=new Map();
  const original={lights_fragment_begin:ShaderChunk.lights_fragment_begin,lights_pars_begin:ShaderChunk.lights_pars_begin};
  const select=document.createElement('select');
  for(const name of ['Grafika • Auto','GTAO','SSR • suv','GTAO + SSR','CSM'])select.add(new Option(name));
  bar.append(select);
  function clear(){
    if(composer){for(const pass of composer.passes)pass.dispose();composer.dispose();composer=null;}
    if(csm){
      csm.remove();csm.dispose();for(const l of csm.lights)l.shadow.dispose();
      csm=null;renderer.shadowMap.enabled=false;sun.visible=true;
      Object.assign(ShaderChunk,original);
      scene.traverse(o=>{if(o.userData.cascadeMaterial){o.material=o.userData.cascadeMaterial;delete o.userData.cascadeMaterial;}});
      for(const material of materials.values())material.dispose();
      materials.clear();
    }
  }
  select.onchange=()=>{
    clear();const i=select.selectedIndex;if(!i)return;
    if(i===4){
      renderer.shadowMap.enabled=true;sun.visible=false;
      csm=new CSM({camera,parent:scene,cascades:3,maxFar:130,shadowMapSize:1024,lightDirection:new Vector3(-3,-7,-4).normalize(),lightIntensity:1.8,mode:'practical'});
      return;
    }
    width=renderer.domElement.width;height=renderer.domElement.height;
    composer=new EffectComposer(renderer);composer.setPixelRatio(1);composer.setSize(width,height);
    if(i===2||i===3){
      const reflections=new SSRPass({renderer,scene,camera,width,height,selects:[water]});
      reflections.opacity=.34;reflections.maxDistance=28;composer.addPass(reflections);
    }else composer.addPass(new RenderPass(scene,camera));
    if(i===1||i===3){
      const ao=new GTAOPass(scene,camera,width,height);
      ao.blendIntensity=.7;composer.addPass(ao);
    }
    composer.addPass(new OutputPass());
  };
  return {dispose:clear,render(){
    if(csm){
      scene.traverse(o=>{
        if(!o.isMesh||!o.material.isMeshStandardMaterial||o.userData.cascadeMaterial||o.material.onBeforeCompile!==Object.getPrototypeOf(o.material).onBeforeCompile)return;
        const base=o.material;
        if(!materials.has(base)){
          const clone=base.clone();materials.set(base,clone);csm.setupMaterial(clone);
        }
        o.userData.cascadeMaterial=base;o.material=materials.get(base);
        o.castShadow=o.receiveShadow=true;
      });
      for(const [base,material] of materials){material.color.copy(base.color);material.emissive.copy(base.emissive);}
      camera.updateMatrixWorld();csm.update();
    }
    if(!composer){renderer.render(scene,camera);return;}
    const el=renderer.domElement;
    if(width!==el.width||height!==el.height){width=el.width;height=el.height;composer.setSize(width,height);}
    composer.render();
  }};
}
