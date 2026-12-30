// The workshop and stage loader can add the engine and load bay. Walk the current
// scene trees at eviction, including those newly fitted parts. Render targets,
// environment maps and uniforms belong to the renderer or the stage.
function visit([exterior,cockpit],resource){
  function collect(node){
    if(node.geometry)resource(node.geometry)
    if(!node.material)return
    for(const material of Array.isArray(node.material)?node.material:[node.material]){
      resource(material)
      for(const [name,value] of Object.entries(material)){
        if(value?.isTexture&&!value.isRenderTargetTexture&&name!=='envMap')resource(value)
      }
    }
  }
  exterior.root.traverse(collect)
  exterior.loose?.traverse(collect)
  cockpit.scene.traverse(collect)
  for(const {rubber,studs} of exterior.treads?.values()??[]){
    resource(rubber)
    if(studs)resource(studs)
  }
}

// Garage selections are serialised by the menu. A failed model is never
// stored, so a failed load keeps the previous selection live and retryable.
export class CarCache {
  constructor(limit=3){
    this.limit=Math.max(1,limit)
    this.models=new Map()
  }
  async load(entry){
    return this.models.get(entry)??Promise.all([entry.exterior(),entry.cockpit()])
  }
  select(entry,pair){
    const live=this.models
    live.delete(entry)
    live.set(entry,pair)
    if(live.size<=this.limit)return
    const oldest=live.keys().next().value
    const discard=new Set()
    visit(live.get(oldest),resource=>discard.add(resource))
    live.delete(oldest)
    for(const keep of live.values())visit(keep,resource=>discard.delete(resource))
    for(const resource of discard)resource.dispose()
  }
}
