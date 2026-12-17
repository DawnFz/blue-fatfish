import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { facePaint } from './paint.js';

const extension='KHR_materials_variants';
/** Export expression textures as glTF variants with the neutral face as a fallback. */
export function exportGLB(character,expressions) {
  const exporter=new GLTFExporter();
  exporter.register(writer=>{
    const mappings=[];
    return {
      /** Generate the four extra materials only when exporting the shared face geometry. */
      async writeMaterialAsync(material) {
        if(material!==character.faceMaterial) return;
        writer.extensionsUsed[extension]=true;
        writer.json.extensions??={};
        writer.json.extensions[extension]={variants:expressions.map(name=>({name}))};
        for(const [i,name] of expressions.entries()) {
          if(name==='neutral') continue;
          const paint=facePaint(); paint.update(name);
          paint.material.name='Expression_'+name;
          paint.material.map.name='Eyes_'+name;
          mappings.push({material:await writer.processMaterialAsync(paint.material),variants:[i]});
        }
      },
      /** Reuse the fallback material for the neutral variant instead of copying its image. */
      writeMesh(mesh,definition) {
        if(mesh.material!==character.faceMaterial) return;
        const prim=definition.primitives[0];
        const neutral={material:prim.material,variants:[expressions.indexOf('neutral')]};
        prim.extensions??={};
        prim.extensions[extension]={mappings:[neutral,...mappings]};
      }
    };
  });
  character.resetPose({keepPlayback:true});
  return exporter.parseAsync(character.object,{binary:true,onlyVisible:true,animations:character.getAnimationClips()});
}
