import { UploadIcon, XIcon } from "lucide-react"
import type { UploadzoneProps } from "../types"

const Uploadzone = ({label, file, onChange, onClear} : UploadzoneProps) => {
  return (
    <div className="relative group">

        <div className={`relative h-64 rounded-2xl border-2 border-dashed transition-all duration-300 flex flex-col items-center justify-center bg-white/2 p-6 ${file ? "border-violet-600/50 bg-violet-500/5" : "bg-white/10 hover:border-violet-500/30 hover:bg-white/5"}`}>
           {file ? (
            <>
            <img src={URL.createObjectURL(file)} alt="preview" className="absolute inset-0 size-full object-cover rounded-xl opacity-60"/>
            <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/40 rounded-xl backdrop-blur-sm">
                <button type="button" onClick={onClear} className="p-2 rounded-full bg-white/10 hover:bg-red-500/20 text-white hover:text-red-400 transition-colors">
                    <XIcon className="size-6"/>
                </button>

                <div className="absolute bottom-4 left-4 right-4 bg-black/50 backdrop-blur-md p-3 rounded-lg border border-white/10 ">
                    <p className="text-sm font-medium truncate">{file.name}</p>
                </div>
            </div>
            </>
           ) : <>
           <div className="size-16 rounded-full bg-white/5 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-300">
            <UploadIcon className="size-8 text-gray-400 group-hover:text-violet-400 transition-colors"/>
           </div>
           <p className="text-lg font-semibold mb-2">{label}</p>
           <p className="text-sm text-gray-400 text-center max-w-[200px]">Drag & drop or click to Upload</p>
           <input type="file" accept="image/*" onChange={onChange} className="absolute inset-0 size-full opacity-0 cursor-pointer"/>
           </>}
        </div>
       
    </div>
  )
}

export default Uploadzone
